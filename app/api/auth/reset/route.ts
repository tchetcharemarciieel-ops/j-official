import { NextResponse } from "next/server";
import { clientIp } from "@/lib/client-ip";
import { z } from "zod";
import { assertSameOrigin, readJson, route } from "@/lib/api";
import { HttpError } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { audit } from "@/lib/audit";

const body = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(200),
  code: z.string().trim().regex(/^\d{6,10}$/, "Saisissez le code à chiffres reçu par e-mail."),
  password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères.").max(200),
});

const attempts = new Map<string, number[]>();
function limited(key: string) {
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter((t) => now - t < 15 * 60 * 1000);
  recent.push(now);
  attempts.set(key, recent);
  return recent.length > 10;
}

/**
 * Réinitialisation du mot de passe par code : le code reçu par e-mail prouve que l'adresse est la bonne,
 * puis le nouveau mot de passe est enregistré. Tout se passe sur le serveur : pas de lien, pas de redirection.
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const input = body.parse(await readJson(req));
  if (limited(`${clientIp(req)}:${input.email}`)) throw new HttpError(429, "Trop d'essais. Patientez quelques minutes ou demandez un nouveau code.");
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: input.email, token: input.code, type: "recovery" });
  if (error) {
    if (/expired|invalid|otp|token/i.test(error.message)) throw new HttpError(400, "Code incorrect ou expiré. Vérifiez le dernier e-mail reçu ou demandez un nouveau code.");
    console.error("[auth/reset] échec Supabase :", error.status, error.message);
    throw new HttpError(503, "La vérification ne répond pas pour le moment. Réessayez dans un instant.");
  }
  const { error: upd } = await supabase.auth.updateUser({ password: input.password });
  if (upd) {
    if (/same.*password|different/i.test(upd.message)) throw new HttpError(400, "Choisissez un mot de passe différent de l'ancien.");
    if (/weak|password/i.test(upd.message)) throw new HttpError(400, "Mot de passe trop faible : ajoutez des lettres, des chiffres ou allongez-le.");
    console.error("[auth/reset] mise à jour impossible :", upd.status, upd.message);
    throw new HttpError(503, "Le mot de passe n'a pas pu être enregistré. Réessayez dans un instant.");
  }
  await audit("account.password_reset", { details: { email: input.email, method: "code" } });
  return NextResponse.json({ ok: true });
});
