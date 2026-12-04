export const dynamic = "force-dynamic";

/** Point de contrôle léger (aucune base de données) : sert à garder le serveur éveillé et à vérifier qu'il répond. */
export function GET() {
  return new Response("ok", { status: 200, headers: { "cache-control": "no-store", "content-type": "text/plain; charset=utf-8" } });
}
export const HEAD = GET;
