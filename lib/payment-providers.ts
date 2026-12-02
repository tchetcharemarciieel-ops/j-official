import "server-only";
import { saspayKey } from "./saspay";
import { adminClient } from "./supabase/admin";

/**
 * Prestataires de paiement des abonnements : trois connecteurs indépendants (SasPay, FeexPay, Zingo Pay).
 * Chacun a son propre fichier, ses propres clés et son propre état ; l'administrateur active ou désactive
 * chaque prestataire et choisit son mode (test / production). Le client choisit parmi les prestataires
 * sélectionnables au moment de payer.
 *
 * Un prestataire n'est « prêt » (`ready`) que si son connecteur sait vérifier un paiement auprès du
 * prestataire lui-même, d'après sa documentation officielle. Tant que ce n'est pas le cas il ne peut pas
 * être activé : MiniSoft n'active jamais un abonnement sans confirmation vérifiée.
 */
export type ProviderId = "saspay" | "feexpay" | "zingopay";
export type ProviderMode = "test" | "live";

export const PROVIDER_CATALOG: { id: ProviderId; label: string; ready: boolean; blocker?: string }[] = [
  { id: "saspay", label: "SasPay", ready: true },
  { id: "feexpay", label: "FeexPay", ready: false, blocker: "Connecteur en attente : l'adresse de vérification du statut et la signature des notifications doivent venir de la documentation officielle FeexPay." },
  { id: "zingopay", label: "Zingo Pay", ready: false, blocker: "Connecteur en attente : la documentation officielle de Zingo Pay est nécessaire (aucun point d'accès n'est supposé)." },
];

/** Clés présentes dans l'environnement du serveur (jamais renvoyées au navigateur). */
export function providerConfigured(id: ProviderId): boolean {
  if (id === "saspay") return saspayKey() !== null;
  if (id === "feexpay") return Boolean((process.env.FEEXPAY_TOKEN || "").trim() && (process.env.FEEXPAY_SHOP_ID || "").trim());
  return Boolean((process.env.ZINGOPAY_API_KEY || "").trim());
}

export type ProviderState = { id: ProviderId; label: string; ready: boolean; blocker?: string; configured: boolean; enabled: boolean; mode: ProviderMode; selectable: boolean };

type SettingRow = { provider: string; enabled: boolean; mode: string };

/** État de chaque prestataire. Sans ligne en base (migration pas encore passée), SasPay reste actif dès que sa clé est là. */
export async function listProviders(): Promise<ProviderState[]> {
  let rows: SettingRow[] = [];
  try {
    const { data } = await adminClient().from("payment_provider_settings").select("provider,enabled,mode");
    rows = (data ?? []) as SettingRow[];
  } catch {
    rows = [];
  }
  return PROVIDER_CATALOG.map((c) => {
    const row = rows.find((r) => r.provider === c.id);
    const enabled = row ? row.enabled : c.id === "saspay";
    const mode: ProviderMode = c.id === "saspay" ? (/^sk_live_/.test((process.env.SASPAY_SECRET_KEY || "").trim()) ? "live" : "test") : row?.mode === "live" ? "live" : "test";
    const configured = providerConfigured(c.id);
    return { ...c, configured, enabled, mode, selectable: c.ready && enabled && configured };
  });
}

export async function selectableProviders() {
  return (await listProviders()).filter((p) => p.selectable);
}

export async function setProvider(id: ProviderId, patch: { enabled?: boolean; mode?: ProviderMode }) {
  const cat = PROVIDER_CATALOG.find((c) => c.id === id);
  if (!cat) throw new Error("Prestataire inconnu.");
  if (id === "saspay" && patch.mode) throw new Error("Le mode de SasPay dépend de sa clé (sk_test… ou sk_live…) : changez la clé sur le serveur.");
  if (patch.enabled && !cat.ready) throw new Error(cat.blocker ?? "Ce prestataire n'est pas encore disponible.");
  const { error } = await adminClient().from("payment_provider_settings").upsert({ provider: id, ...patch, updated_at: new Date().toISOString() }, { onConflict: "provider" });
  if (error) throw new Error("Enregistrement impossible.");
}
