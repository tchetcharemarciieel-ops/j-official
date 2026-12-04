import "server-only";
import { randomBytes } from "node:crypto";
import { HttpError, draftSpec, getAccess, publishedSpec, type ProjectRow } from "../access";
import { adminClient } from "../supabase/admin";
import { projectLocked } from "../unlock";
import { PRINT_BUCKET, PRINT_KEEP_DAYS, PRINT_OPTIONS, PRINT_SETTINGS_ENTITY, checkFileMeta, clientFromJob, findClient, printSettings, matchesSignature, newPrintReference, parsePrintIntake, safeFileName } from "./model";

/**
 * Réception publique des fichiers d'une imprimerie (QR code). Aucune session client : le client reçoit un
 * n° de travail et un lien de suivi secret. Les fichiers vont dans un espace de stockage privé ; seul
 * l'imprimeur connecté les télécharge, par un lien temporaire. Les écritures se font au nom du propriétaire.
 */
export type PrintCtx = { project: ProjectRow; name: string; primary: string; demo: boolean };

const CONTENT_TYPES: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", txt: "text/plain", doc: "application/msword", xls: "application/vnd.ms-excel", ppt: "application/vnd.ms-powerpoint",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", odt: "application/vnd.oasis.opendocument.text",
};

/**
 * Imprimerie par son adresse publique. `wantDemo` : test avant publication, réservé au propriétaire et aux
 * administrateurs connectés ; les travaux envoyés sont alors des données de test, séparées des données réelles.
 */
const shopCache = new Map<string, { at: number; ctx: PrintCtx }>();
const SHOP_TTL_MS = 15_000;

export async function publicPrintShop(slug: string, wantDemo = false): Promise<PrintCtx> {
  if (!/^[a-z0-9][a-z0-9-]{2,60}$/.test(slug)) throw new HttpError(404, "Imprimerie introuvable.");
  // Réception publique : on évite de refaire 4 requêtes à chaque envoi (serveur lent, réseau mobile).
  const hit = wantDemo ? undefined : shopCache.get(slug);
  if (hit && Date.now() - hit.at < SHOP_TTL_MS) return hit.ctx;
  const { data } = await adminClient().from("projects").select("*").eq("slug", slug).maybeSingle();
  const project = data as ProjectRow | null;
  if (!project) throw new HttpError(404, "Imprimerie introuvable.");
  if (wantDemo) {
    const access = await getAccess(project.id).catch(() => null);
    if (!access || (access.role !== "owner" && access.role !== "admin")) throw new HttpError(403, "Le test est réservé au propriétaire de l'imprimerie : connectez-vous avec son compte.");
  }
  if ((!wantDemo && project.status === "suspended") || (await projectLocked(project))) throw new HttpError(423, "Cette imprimerie ne reçoit pas de fichiers pour le moment.");
  const spec = wantDemo ? (draftSpec(project) ?? publishedSpec(project)) : publishedSpec(project);
  if (!spec || !spec.entities.some((e) => e.key === "impressions")) throw new HttpError(404, "Ce logiciel ne reçoit pas de fichiers à imprimer.");
  const ctx = { project, name: spec.name || project.name, primary: spec.theme.primary, demo: wantDemo };
  if (!wantDemo) {
    if (shopCache.size > 200) shopCache.clear();
    shopCache.set(slug, { at: Date.now(), ctx });
  }
  return ctx;
}

/** Informations publiques : nom, couleur, options proposées, coordonnées et tarifs fixés par l'imprimerie. */
export async function printInfo(ctx: PrintCtx) {
  const { data } = await adminClient().from("records").select("data").eq("project_id", ctx.project.id).eq("entity", PRINT_SETTINGS_ENTITY).eq("is_demo", ctx.demo).order("created_at").limit(1).maybeSingle();
  const s = printSettings(data?.data as Record<string, unknown> | undefined);
  return { name: ctx.name, primary: ctx.primary, options: PRINT_OPTIONS, demo: ctx.demo, adresse: s.adresse, telephone: s.telephone, devise: s.devise, prix_nb: s.prix_nb, prix_couleur: s.prix_couleur, message: s.message, logo: s.logo };
}

export type PrintStatus = { reference: string; statut: string; client: string; fichier_nom: string; copies: number; couleur: string; recto_verso: string; format: string; finition: string; prix: number | null; updated_at: string };

/** Nettoyage des fichiers terminés : au plus une fois toutes les 10 minutes par imprimerie. */
const lastPurge = new Map<string, number>();

export async function submitPrint(ctx: PrintCtx, fields: Record<string, unknown>, file: File): Promise<{ reference: string; token: string }> {
  const parsed = parsePrintIntake(fields);
  if (!parsed.ok) throw new HttpError(422, Object.values(parsed.errors)[0] ?? "Formulaire invalide.");
  const meta = checkFileMeta(file.name, file.size);
  if (!meta.ok) throw new HttpError(422, meta.error);
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf.byteLength !== file.size || !matchesSignature(meta.ext, buf.subarray(0, 8))) throw new HttpError(422, "Le contenu du fichier ne correspond pas à son format.");
  const db = adminClient();
  const id = crypto.randomUUID();
  const name = safeFileName(file.name);
  const path = `${ctx.project.id}/${id}/${name}`;
  const up = await db.storage.from(PRINT_BUCKET).upload(path, buf, { contentType: CONTENT_TYPES[meta.ext] ?? "application/octet-stream", upsert: false });
  if (up.error) {
    console.error(`[print] stockage refusé : ${up.error.message}`);
    throw new HttpError(502, "Envoi du fichier impossible pour le moment. Réessayez.");
  }
  const reference = newPrintReference();
  const token = randomBytes(18).toString("base64url");
  const { error } = await db.from("records").insert({
    id,
    project_id: ctx.project.id,
    entity: "impressions",
    is_demo: ctx.demo,
    created_by: ctx.project.owner_id,
    updated_by: ctx.project.owner_id,
    data: { ...parsed.data, reference, fichier_nom: name, fichier_chemin: path, fichier_taille: file.size, prix: null, statut: "Reçu", suivi: token, origine: "En ligne (QR)" },
  });
  if (error) {
    await db.storage.from(PRINT_BUCKET).remove([path]);
    throw new HttpError(500, "Enregistrement impossible. Réessayez.");
  }
  await registerClient(ctx, parsed.data).catch((e) => console.error(`[print] client non enregistré : ${e instanceof Error ? e.message : e}`));
  const last = lastPurge.get(ctx.project.id) ?? 0;
  if (Date.now() - last > 600_000) {
    lastPurge.set(ctx.project.id, Date.now());
    void purgeFinished(ctx.project.id).catch(() => {});
  }
  return { reference, token };
}

/**
 * Chaque commande enregistre son client dans la liste des clients de l'imprimerie : retrouvé par son téléphone (ou son nom),
 * créé s'il est nouveau, complété s'il n'avait pas encore de numéro. Un échec ne bloque jamais l'envoi du fichier.
 */
async function registerClient(ctx: PrintCtx, job: { client: string; telephone: string | null }) {
  const fiche = clientFromJob(job);
  if (!fiche) return;
  const db = adminClient();
  const { data } = await db.from("records").select("id,data").eq("project_id", ctx.project.id).eq("entity", "clients").eq("is_demo", ctx.demo).limit(2000);
  const rows = (data ?? []) as { id: string; data: Record<string, unknown> }[];
  const known = findClient(rows, job.client, job.telephone);
  if (!known) {
    await db.from("records").insert({ project_id: ctx.project.id, entity: "clients", is_demo: ctx.demo, created_by: ctx.project.owner_id, updated_by: ctx.project.owner_id, data: fiche });
    return;
  }
  if (job.telephone && !known.data.telephone) await db.from("records").update({ data: { ...known.data, telephone: job.telephone }, updated_by: ctx.project.owner_id }).eq("id", known.id).eq("project_id", ctx.project.id);
}

/** Suivi par jeton secret : aucune donnée d'un autre client, aucun chemin de fichier. */
export async function trackPrint(ctx: PrintCtx, token: string): Promise<PrintStatus | null> {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const { data } = await adminClient().from("records").select("data,updated_at").eq("project_id", ctx.project.id).eq("entity", "impressions").eq("is_demo", ctx.demo).eq("data->>suivi", token).maybeSingle();
  if (!data) return null;
  const d = data.data as Record<string, unknown>;
  return {
    reference: String(d.reference ?? ""),
    statut: String(d.statut ?? "Reçu"),
    client: String(d.client ?? ""),
    fichier_nom: String(d.fichier_nom ?? ""),
    copies: Number(d.copies ?? 1),
    couleur: String(d.couleur ?? ""),
    recto_verso: String(d.recto_verso ?? ""),
    format: String(d.format ?? ""),
    finition: String(d.finition ?? ""),
    prix: typeof d.prix === "number" ? d.prix : null,
    updated_at: String(data.updated_at),
  };
}

/** Supprime les fichiers des travaux retirés ou annulés depuis plus de `PRINT_KEEP_DAYS` jours. */
export async function purgeFinished(projectId: string) {
  const db = adminClient();
  const before = new Date(Date.now() - PRINT_KEEP_DAYS * 86400_000).toISOString();
  const { data } = await db.from("records").select("id,data").eq("project_id", projectId).eq("entity", "impressions").in("data->>statut", ["Retiré", "Annulé"]).lt("updated_at", before).not("data->>fichier_chemin", "is", null).limit(50);
  for (const r of data ?? []) {
    const d = r.data as Record<string, unknown>;
    if (typeof d.fichier_chemin !== "string") continue;
    await db.storage.from(PRINT_BUCKET).remove([d.fichier_chemin]);
    await db.from("records").update({ data: { ...d, fichier_chemin: null, fichier_supprime: true } }).eq("id", r.id).eq("project_id", projectId);
  }
  // Fichiers de test : supprimés après le même délai, quel que soit le statut.
  const { data: tests } = await db.from("records").select("id,data").eq("project_id", projectId).eq("entity", "impressions").eq("is_demo", true).lt("updated_at", before).not("data->>fichier_chemin", "is", null).limit(50);
  for (const r of tests ?? []) {
    const d = r.data as Record<string, unknown>;
    if (typeof d.fichier_chemin !== "string") continue;
    await db.storage.from(PRINT_BUCKET).remove([d.fichier_chemin]);
    await db.from("records").update({ data: { ...d, fichier_chemin: null, fichier_supprime: true } }).eq("id", r.id).eq("project_id", projectId);
  }
}
