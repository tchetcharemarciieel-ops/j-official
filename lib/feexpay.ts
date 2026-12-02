/**
 * FeexPay : lecture d'une transaction, d'après les exemples de réponse fournis par FeexPay (pas encore branchée).
 *
 * Observé : la même `reference` peut d'abord être `FAILED` (ex. raison `PAYER_NOT_FOUND`) puis `SUCCESSFUL` :
 * un échec n'est donc jamais définitif. La charge utile ne porte pas de devise ni de signature.
 *
 * Ce module ne contient AUCUN appel réseau : l'adresse de vérification du statut et la signature des
 * notifications ne sont pas encore connues de la documentation officielle. Tant qu'elles ne le sont pas,
 * FeexPay ne peut pas être activé (voir lib/payment-providers.ts) et aucun abonnement n'est activé par lui.
 */
export type FeexpayState = "succeeded" | "failed" | "pending";
export type FeexpayTransaction = { reference: string; orderId: string; state: FeexpayState; amount: number; network: string; reason: string };

export function parseFeexpayTransaction(raw: unknown): FeexpayTransaction | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const reference = typeof p.reference === "string" ? p.reference.trim() : "";
  const amount = typeof p.amount === "number" ? p.amount : Number.parseFloat(String(p.amount ?? ""));
  if (!reference || !Number.isFinite(amount)) return null;
  const status = String(p.status ?? "").toUpperCase();
  return {
    reference,
    orderId: typeof p.order_id === "string" ? p.order_id : reference,
    state: status === "SUCCESSFUL" ? "succeeded" : status === "FAILED" ? "failed" : "pending",
    amount,
    network: typeof p.reseau === "string" ? p.reseau : "",
    reason: typeof p.reason === "string" ? p.reason : "",
  };
}
