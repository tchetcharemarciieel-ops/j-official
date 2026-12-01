import { readFile } from "node:fs/promises";
import path from "node:path";
import { publicRestaurant } from "@/lib/venue/public";

export const dynamic = "force-dynamic";

/**
 * MiniPlay Arcade : l'application de jeux (page autonome) reçoit ici sa configuration (restaurant, menu,
 * classement, jeton de la commande). Elle est affichée dans la page de suivi de la commande.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const slug = url.searchParams.get("r") ?? "";
  const token = url.searchParams.get("t") ?? "";
  const demo = url.searchParams.get("demo") === "1";
  if (!/^[a-z0-9][a-z0-9-]{2,60}$/.test(slug) || !/^[A-Za-z0-9_-]{16,64}$/.test(token)) return new Response("Lien invalide.", { status: 404 });
  let name = "";
  try {
    name = (await publicRestaurant(slug, demo)).name;
  } catch {
    return new Response("Restaurant introuvable.", { status: 404 });
  }
  const config = {
    demo: false,
    restaurantId: slug,
    restaurantName: name.slice(0, 60),
    menuUrl: `/r/${slug}${demo ? "?demo=1" : ""}`,
    parentOrigin: url.origin,
    leaderboardEndpoint: `/api/public/play/${slug}/${token}`,
    orderStatusUrl: null,
    orderPollMs: 15000,
  };
  const json = JSON.stringify(config).replace(/</g, "\\u003c");
  let html = await readFile(path.join(process.cwd(), "lib", "miniplay", "arcade.html"), "utf8");
  html = html.replace("<script>window.MINIPLAY_CONFIG={demo:true};</script>", `<script>window.MINIPLAY_CONFIG=${json};</script>`);
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
}
