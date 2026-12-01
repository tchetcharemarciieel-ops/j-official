import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { limited } from "@/lib/venue/public";
import { assertSameOrigin, readJson, route } from "@/lib/api";
import { HttpError } from "@/lib/access";
import { mailerConfigured, resetCodeMail, sendMail } from "@/lib/mailer";
import { CODE_TTL_MS, MAX_PER_EMAIL_HOUR, MAX_PER_IP_HOUR, MIN_GAP_MS, findUserId, newCode, recentRequests, storeCode } from "@/lib/password-reset";

const body = z.object({ email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(200) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Mot de passe oublié, étape 1 : un code à 6 chiffres est généré, conservé sous forme hachée, et envoyé par e-mail.
 * La réponse est identique que l'adresse ait un compte ou non : on ne révèle jamais l'existence d'un compte.
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const { email } = body.parse(await readJson(req));
  const ip = clientIp(req);
  if (limited(`forgot:${ip}`, 8)) throw new HttpError(429, "Trop de demandes. Réessayez dans quelques minutes.");
  if (!mailerConfigured()) throw new HttpError(503, "L'envoi d'e-mails n'est pas encore configuré sur ce site. Contactez l'administrateur.");
  const r = await recentRequests(email, ip);
  if (r.emailCount >= MAX_PER_EMAIL_HOUR || r.ipCount >= MAX_PER_IP_HOUR || Date.now() - r.lastAt < MIN_GAP_MS) throw new HttpError(429, "Trop de demandes. Patientez un moment avant de demander un nouveau code (3 par heure au maximum).");
  const started = Date.now();
  const userId = await findUserId(email);
  const code = newCode();
  await storeCode(email, userId, code, ip);
  if (userId) {
    try {
      const m = resetCodeMail(code, CODE_TTL_MS / 60000);
      await sendMail(email, m.subject, m.html, m.text);
    } catch (e) {
      console.error("[auth/forgot] envoi impossible :", e instanceof Error ? e.message : e);
    }
  } else {
    // Même durée de réponse qu'avec un envoi réel.
    await sleep(Math.max(0, 600 - (Date.now() - started)) + Math.floor(Math.random() * 150));
  }
  return NextResponse.json({ ok: true, expiresInSeconds: CODE_TTL_MS / 1000 });
});
