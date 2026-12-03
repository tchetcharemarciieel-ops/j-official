import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { HttpError } from "@/lib/access";
import { publicPrintShop, trackPrint } from "@/lib/print/public";
import { clientIp, limited } from "@/lib/venue/public";

type Ctx = { params: Promise<{ slug: string }> };

/** Suivi d'un travail par son jeton secret (jamais par le seul n° de travail). */
export const GET = route(async (req, { params }: Ctx) => {
  const { slug } = await params;
  if (limited(`print-track:${clientIp(req)}`, 60)) throw new HttpError(429, "Trop de requêtes.");
  const sp = new URL(req.url).searchParams;
  const ctx = await publicPrintShop(slug, sp.get("apercu") === "1");
  const status = await trackPrint(ctx, sp.get("t") ?? "");
  if (!status) throw new HttpError(404, "Travail introuvable.");
  return NextResponse.json({ name: ctx.name, primary: ctx.primary, demo: ctx.demo, job: status }, { headers: { "cache-control": "no-store" } });
});
