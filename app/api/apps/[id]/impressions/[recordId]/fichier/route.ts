import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { HttpError } from "@/lib/access";
import { appContext, requireEntity } from "@/lib/app-data";
import { adminClient } from "@/lib/supabase/admin";
import { PRINT_BUCKET } from "@/lib/print/model";

type Ctx = { params: Promise<{ id: string; recordId: string }> };

/** Téléchargement du fichier d'un travail par l'équipe de l'imprimerie : lien temporaire de 60 secondes. */
export const GET = route(async (req, { params }: Ctx) => {
  const { id, recordId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(recordId)) throw new HttpError(404, "Travail introuvable.");
  const mode = new URL(req.url).searchParams.get("mode") === "demo" ? "demo" : "live";
  const ctx = await appContext(id, mode);
  requireEntity(ctx, "impressions", "read");
  const db = adminClient();
  const { data } = await db.from("records").select("data").eq("id", recordId).eq("project_id", id).eq("entity", "impressions").eq("is_demo", mode === "demo").maybeSingle();
  const d = (data?.data ?? null) as Record<string, unknown> | null;
  if (!d) throw new HttpError(404, "Travail introuvable.");
  if (typeof d.fichier_chemin !== "string") throw new HttpError(410, d.fichier_supprime ? "Le fichier a été supprimé après le retrait du travail." : "Ce travail n'a pas de fichier.");
  const signed = await db.storage.from(PRINT_BUCKET).createSignedUrl(d.fichier_chemin, 60, { download: typeof d.fichier_nom === "string" ? d.fichier_nom : true });
  if (signed.error || !signed.data?.signedUrl) throw new HttpError(502, "Fichier indisponible pour le moment.");
  return NextResponse.redirect(signed.data.signedUrl, 302);
});
