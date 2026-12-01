import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { limited } from "@/lib/venue/public";
import { assertSameOrigin, readJson, route } from "@/lib/api";
import { HttpError } from "@/lib/access";
import { verifyCode } from "@/lib/password-reset";

const body = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(200),
  code: z.string().trim().regex(/^\d{6}$/, "Saisissez les 6 chiffres du code."),
});

/** Étape 2 : vérification du code (5 essais au plus par code). En cas de succès : un jeton à usage unique pour l'étape 3. */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const { email, code } = body.parse(await readJson(req));
  if (limited(`forgot-verify:${clientIp(req)}`, 12)) throw new HttpError(429, "Trop d'essais. Patientez une minute.");
  const r = await verifyCode(email, code);
  if (r.ok) return NextResponse.json({ ok: true, token: r.token });
  if (r.reason === "locked") throw new HttpError(429, "Trop d'essais incorrects. Ce code n'est plus valable : demandez-en un nouveau.");
  throw new HttpError(400, "Code incorrect ou expiré. Vérifiez le dernier e-mail reçu ou demandez un nouveau code.");
});
