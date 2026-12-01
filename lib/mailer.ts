import "server-only";

/**
 * Envoi d'e-mails transactionnels (codes de vérification). Utilise Resend : il faut RESEND_API_KEY et MAIL_FROM
 * (adresse d'un domaine vérifié chez Resend, par ex. « MiniSoft RCA <no-reply@minisoft.site> »).
 */
export function mailerConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
}

export async function sendMail(to: string, subject: string, html: string, text: string): Promise<void> {
  if (!mailerConfigured()) throw new Error("mailer_not_configured");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, html, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`mail_failed_${res.status}`);
}

/** Message du code de réinitialisation du mot de passe. */
export function resetCodeMail(code: string, minutes: number) {
  const subject = `Votre code MiniSoft RCA : ${code}`;
  const text = `Votre code de vérification MiniSoft RCA : ${code}\n\nIl est valable ${minutes} minutes. Saisissez-le sur la page « Mot de passe oublié » pour choisir un nouveau mot de passe.\n\nSi vous n'avez rien demandé, ignorez cet e-mail : votre mot de passe ne change pas.`;
  const html = `<div style="font-family:system-ui,Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#0f172a">
<h2 style="margin:0 0 12px">Changer votre mot de passe</h2>
<p>Voici votre code de vérification MiniSoft RCA :</p>
<p style="font-size:34px;letter-spacing:10px;font-weight:700;background:#eff6ff;border-radius:12px;padding:16px;text-align:center;margin:16px 0">${code}</p>
<p>Il est valable <strong>${minutes} minutes</strong>. Saisissez-le sur la page « Mot de passe oublié » pour choisir un nouveau mot de passe.</p>
<p style="color:#64748b;font-size:13px">Si vous n'avez rien demandé, ignorez cet e-mail : votre mot de passe ne change pas. Ne communiquez jamais ce code.</p>
</div>`;
  return { subject, html, text };
}
