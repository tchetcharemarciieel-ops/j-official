import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { limited } from "@/lib/venue/public";
import { assertSameOrigin, readJson, route } from "@/lib/api";
import { HttpError } from "@/lib/access";
import { audit } from "@/lib/audit";
import { adminClient } from "@/lib/supabase/admin";
import { consumeToken } from "@/lib/password-reset";

const body = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(200),
  token: z.string().min(20).max(200),
  password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères.").max(200),
});

/** Étape 3 : après validation du code, enregistre le nouveau mot de passe. Le jeton et le code sont invalidés aussitôt. */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const { email, token, password } = body.parse(await readJson(req));
  if (limited(`forgot-reset:${clientIp(req)}`, 10)) throw new HttpError(429, "Trop d'essais. Patientez une minute.");
  const userId = await consumeToken(email, token);
  if (!userId) throw new HttpError(400, "La vérification a expiré. Recommencez : demandez un nouveau code.");
  const { error } = await adminClient().auth.admin.updateUserById(userId, { password });
  if (error) {
    if (/same.*password|different from the old/i.test(error.message)) throw new HttpError(400, "Choisissez un mot de passe différent de l'ancien. Recommencez la demande de code.");
    if (/weak|password/i.test(error.message)) throw new HttpError(400, "Mot de passe trop faible : allongez-le ou ajoutez des chiffres. Recommencez la demande de code.");
    console.error("[auth/forgot/reset] mise à jour impossible :", error.status, error.message);
    throw new HttpError(503, "Le mot de passe n'a pas pu être enregistré. Recommencez dans un instant.");
  }
  await audit("account.password_reset", { actorId: userId, details: { method: "code" } });
  return NextResponse.json({ ok: true });
});
