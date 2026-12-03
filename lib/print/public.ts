import "server-only";
import { randomBytes } from "node:crypto";
import { HttpError, publishedSpec, type ProjectRow } from "../access";
import { adminClient } from "../supabase/admin";
import { projectLocked } from "../unlock";
import { PRINT_BUCKET, PRINT_KEEP_DAYS, PRINT_OPTIONS, checkFileMeta, matchesSignature, newPrintReference, parsePrintIntake, safeFileName } from "./model";

/**
 * Réception publique des fichiers d'une imprimerie (QR code). Aucune session client : le client reçoit un
 * n° de travail et un lien de suivi secret. Les fichiers vont dans un espace de stockage privé ; seul
 * l'imprimeur connecté les télécharge, par un lien temporaire. Les écritures se font au nom du propriétaire.
 */
export type PrintCtx = { project: ProjectRow; name: string; primary: string };

const CONTENT_TYPES: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", txt: "text/plain", doc: "application/msword", xls: "application/vnd.ms-excel", ppt: "application/vnd.ms-powerpoint",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", odt: "application/vnd.oasis.opendocument.text",
};

export async function publicPrintShop(slug: string): Promise<PrintCtx> {
  if (!/^[a-z0-9][a-z0-9-]{2,60}$/.test(slug)) throw new HttpError(404, "Imprimerie introuvable.");
  const { data } = await adminClient().from("projects").select("*").eq("slug", slug).maybeSingle();
  const project = data as ProjectRow | null;
  if (!project) throw new HttpError(404, "Imprimerie introuvable.");
  if (project.status === "suspended" || (await projectLocked(project))) throw new HttpError(423, "Cette imprimerie ne reçoit pas de fichiers pour le moment.");
  const spec = publishedSpec(project);
  if (!spec || !spec.entities.some((e) => e.key === "impressions")) throw new HttpError(404, "Ce logiciel ne reçoit pas de fichiers à imprimer.");
  return { project, name: spec.name || project.name, primary: spec.theme.primary };
}

export const printInfo = (ctx: PrintCtx) => ({ name: ctx.name, primary: ctx.primary, options: PRINT_OPTIONS });

export type PrintStatus = { reference: string; statut: string; client: string; fichier_nom: string; copies: number; couleur: string; recto_verso: string; format: string; finition: string; prix: number | null; updated_at: string };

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
  if (up.error) throw new HttpError(502, "Envoi du fichier impossible pour le moment. Réessayez.");
  const reference = newPrintReference();
  const token = randomBytes(18).toString("base64url");
  const { error } = await db.from("records").insert({
    id,
    project_id: ctx.project.id,
    entity: "impressions",
    is_demo: false,
    created_by: ctx.project.owner_id,
    updated_by: ctx.project.owner_id,
    data: { ...parsed.data, reference, fichier_nom: name, fichier_chemin: path, fichier_taille: file.size, prix: null, statut: "Reçu", suivi: token, origine: "En ligne (QR)" },
  });
  if (error) {
    await db.storage.from(PRINT_BUCKET).remove([path]);
    throw new HttpError(500, "Enregistrement impossible. Réessayez.");
  }
  void purgeFinished(ctx.project.id).catch(() => {});
  return { reference, token };
}

/** Suivi par jeton secret : aucune donnée d'un autre client, aucun chemin de fichier. */
export async function trackPrint(ctx: PrintCtx, token: string): Promise<PrintStatus | null> {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const { data } = await adminClient().from("records").select("data,updated_at").eq("project_id", ctx.project.id).eq("entity", "impressions").eq("is_demo", false).eq("data->>suivi", token).maybeSingle();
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
}
