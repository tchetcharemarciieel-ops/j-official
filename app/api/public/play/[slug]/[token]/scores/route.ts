import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson, route } from "@/lib/api";
import { HttpError } from "@/lib/access";
import { adminClient } from "@/lib/supabase/admin";
import { clientIp, limited, publicRestaurant, trackOrder } from "@/lib/venue/public";
import { GAME_IDS } from "@/lib/miniplay/catalog";

type Ctx = { params: Promise<{ slug: string; token: string }> };
const BAD = /(merde|pute|connard|salope|encul|nique|fuck|shit|bitch|nazi)/i;
/** Commande réelle d'abord ; sinon (propriétaire connecté) commande du mode test. */
async function resolve(slug: string, token: string) {
  const real = await publicRestaurant(slug, false);
  if (await trackOrder(real, token)) return real;
  const test = await publicRestaurant(slug, true).catch(() => null);
  if (test && (await trackOrder(test, token))) return test;
  throw new HttpError(403, "Le classement est réservé aux clients qui ont passé une commande.");
}
const dayOk = (d: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && Math.abs(Date.parse(d) - Date.now()) < 2 * 86_400_000 ? d : new Date().toISOString().slice(0, 10));

/** Classement du jour d'un jeu pour ce restaurant (format attendu par MiniPlay Arcade : liste de { pseudo, score, level }). */
export const GET = route(async (req, { params }: Ctx) => {
  const { slug, token } = await params;
  if (limited(`play-board:${clientIp(req)}`, 60)) throw new HttpError(429, "Trop de requêtes : patientez un instant.");
  const url = new URL(req.url);
  const game = z.enum(GAME_IDS).parse(url.searchParams.get("game"));
  const p = await resolve(slug, token);
  const { data } = await adminClient().from("miniplay_scores").select("nickname,score,level").eq("project_id", p.project.id).eq("is_demo", p.demo).eq("game", game).eq("day", dayOk(url.searchParams.get("date"))).order("score", { ascending: false }).limit(50);
  return NextResponse.json((data ?? []).map((r) => ({ pseudo: r.nickname, score: r.score, level: r.level })), { headers: { "cache-control": "no-store" } });
});

const body = z.object({
  game: z.enum(GAME_IDS),
  pseudo: z.string().trim().min(2).max(14).regex(/^[\p{L}\p{N} _.\-]+$/u),
  score: z.number().int().min(1).max(10_000_000),
  level: z.number().int().min(0).max(999).default(1),
  date: z.string().optional(),
});

/** Enregistre un score. Réservé aux clients ayant une commande (jeton de suivi valide). */
export const POST = route(async (req, { params }: Ctx) => {
  const { slug, token } = await params;
  const input = body.parse(await readJson(req, 4_000));
  if (limited(`play-score:${clientIp(req)}`, 30) || limited(`play-score-t:${token}`, 20)) throw new HttpError(429, "Trop de scores envoyés : patientez un instant.");
  if (BAD.test(input.pseudo)) throw new HttpError(400, "Pseudo non autorisé.");
  const p = await resolve(slug, token);
  const { error } = await adminClient().from("miniplay_scores").insert({ project_id: p.project.id, is_demo: p.demo, game: input.game, nickname: input.pseudo, score: input.score, level: Math.max(1, input.level), day: dayOk(input.date ?? null) });
  if (error) {
    console.error("[miniplay] enregistrement impossible :", error.message);
    throw new HttpError(503, "Le score n'a pas pu être enregistré.");
  }
  return NextResponse.json({ ok: true });
});
