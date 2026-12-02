import "server-only";

/**
 * FeexPay : initialisation d'un paiement, d'après l'exemple de la documentation officielle fournie
 * (POST https://api.feexpay.me/api/transactions/public/requesttopay/init, en-tête `Authorization: Bearer <clé fp_…>`,
 * réponse { reference, message, payment_url, status, expires_at }).
 *
 * NON ENCORE ACTIVABLE : la vérification du statut d'une transaction (et la signature des notifications)
 * n'est pas encore connue de la documentation officielle ; FeexPay reste donc « non prêt » dans
 * lib/payment-providers.ts et aucun abonnement ne peut être activé par lui.
 * Variables serveur : FEEXPAY_TOKEN (clé API fp_…, jamais dans le code) et FEEXPAY_SHOP_ID.
 */
export const FEEXPAY_INIT_URL = "https://api.feexpay.me/api/transactions/public/requesttopay/init";

export class FeexpayError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export type FeexpayInit = { reference: string; paymentUrl: string; status: string; expiresAt: string | null };
export type FeexpayInitInput = {
  amountXof: number;
  description: string;
  /** Notre identifiant de paiement : renvoyé tel quel par FeexPay, il relie la transaction à notre ligne `payments`. */
  callbackInfo: string;
  customer: { firstName: string; lastName: string; email: string; phoneNumber?: string; city?: string; zip?: string; country?: string };
};

/** L'adresse de paiement renvoyée doit être en HTTPS sur un domaine feexpay.me avant d'y rediriger un client. */
export function safeFeexpayUrl(u: unknown): string | null {
  if (typeof u !== "string") return null;
  try {
    const url = new URL(u);
    return url.protocol === "https:" && (url.hostname === "feexpay.me" || url.hostname.endsWith(".feexpay.me")) ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function feexpayInit(input: FeexpayInitInput, fetchImpl: typeof fetch = fetch): Promise<FeexpayInit> {
  const token = (process.env.FEEXPAY_TOKEN || "").trim();
  const shop = (process.env.FEEXPAY_SHOP_ID || "").trim();
  if (!token || !shop) throw new FeexpayError(503, "FeexPay n'est pas encore configuré.");
  const c = input.customer;
  let res: Response;
  try {
    res = await fetchImpl(FEEXPAY_INIT_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json" },
      // Seules les informations réellement connues du client sont envoyées : rien n'est inventé.
      body: JSON.stringify({
        shop,
        amount: String(Math.round(input.amountXof)),
        currency: "XOF",
        firstName: c.firstName,
        lastName: c.lastName,
        email: c.email,
        ...(c.phoneNumber ? { phoneNumber: c.phoneNumber } : {}),
        ...(c.city ? { city: c.city } : {}),
        ...(c.zip ? { zip: c.zip } : {}),
        ...(c.country ? { country: c.country } : {}),
        description: input.description,
        callback_info: input.callbackInfo,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new FeexpayError(502, "FeexPay ne répond pas pour le moment. Réessayez dans un instant.");
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !body) throw new FeexpayError(res.status >= 400 ? res.status : 502, typeof body?.message === "string" ? body.message : `FeexPay a refusé la demande (${res.status}).`);
  const paymentUrl = safeFeexpayUrl(body.payment_url);
  const reference = typeof body.reference === "string" ? body.reference.trim() : "";
  if (!reference || !paymentUrl) throw new FeexpayError(502, "FeexPay n'a pas renvoyé de page de paiement valide.");
  return { reference, paymentUrl, status: String(body.status ?? "PENDING").toUpperCase(), expiresAt: typeof body.expires_at === "string" ? body.expires_at : null };
}
