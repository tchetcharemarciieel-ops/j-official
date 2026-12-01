import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { limited } from "@/lib/venue/public";
import { assertSameOrigin, readJson, route } from "@/lib/api";
import { HttpError } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { siteOrigin } from "@/lib/site-origin";

const body = z.object({ email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(200) });

/**
 * Mot de passe oublié, envoyé par le serveur (comme la connexion) : fonctionne même quand le navigateur
 * ne peut pas joindre directement le service d'authentification. La réponse est la même que le compte existe ou non.
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const input = body.parse(await readJson(req));
  if (limited(`forgot:${clientIp(req)}`, 5) || limited(`forgot:${input.email}`, 3)) throw new HttpError(429, "Trop de demandes. Réessayez dans quelques minutes.");
  const { error } = await (await createClient()).auth.resetPasswordForEmail(input.email, { redirectTo: `${siteOrigin(req)}/auth/callback?next=/reinitialiser` });
  if (error) {
    if (/rate limit|too many|seconds/i.test(error.message) || error.status === 429) throw new HttpError(429, "Trop d'e-mails envoyés pour le moment. Réessayez dans quelques minutes (ou dans une heure).");
    if (/sending.*email|smtp/i.test(error.message)) {
      console.error("[auth/forgot] envoi de l'e-mail impossible (réglage SMTP de Supabase) :", error.message);
      throw new HttpError(503, "L'e-mail n'a pas pu être envoyé : le service d'envoi d'e-mails n'est pas encore bien réglé. Réessayez plus tard.");
    }
    console.error("[auth/forgot] échec Supabase :", error.status, error.message);
    throw new HttpError(503, "Envoi impossible pour le moment. Réessayez dans un instant.");
  }
  return NextResponse.json({ ok: true });
});
