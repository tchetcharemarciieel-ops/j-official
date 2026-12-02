import { NextResponse } from "next/server";
import { assertSameOrigin, route } from "@/lib/api";
import { getProfile } from "@/lib/auth";
import { startPlanCheckout } from "@/lib/billing";
import { selectableProviders } from "@/lib/payment-providers";
import { SasPayError } from "@/lib/saspay";
import { clientIp, limited } from "@/lib/venue/public";
import { siteOrigin } from "@/lib/site-origin";

/**
 * Bouton « Payer » d'une formule (formulaire de la page Abonnement) : crée la session de paiement
 * SasPay au nom du client connecté puis l'y redirige. En cas d'erreur, retour sur la page avec
 * un message lisible.
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const origin = siteOrigin(req);
  const back = (msg: string) => NextResponse.redirect(`${origin}/espace/abonnement?erreur=${encodeURIComponent(msg)}`, 303);
  const profile = await getProfile();
  if (!profile) return NextResponse.redirect(`${origin}/connexion?next=${encodeURIComponent("/espace/abonnement")}`, 303);
  if (profile.suspended) return back("Compte suspendu.");
  const providers = await selectableProviders();
  if (!providers.length) return back("Le paiement en ligne n'est pas encore activé. Utilisez le lien de paiement ou contactez l'assistance.");
  if (limited(`billing:${profile.id}`, 10) || limited(`billing-ip:${clientIp(req)}`, 30)) return back("Trop de tentatives : réessayez dans une minute.");
  const form = await req.formData().catch(() => null);
  const plan = String(form?.get("plan") ?? "").slice(0, 40);
  if (!/^[a-z0-9_-]{2,40}$/.test(plan)) return back("Formule invalide.");
  if (plan === profile.plan) return back("C'est déjà votre formule actuelle.");
  // Prestataire choisi par le client : il doit être activé par l'administrateur et prêt (vérification possible).
  const wanted = String(form?.get("provider") ?? "").slice(0, 20);
  const provider = wanted ? providers.find((p) => p.id === wanted) : providers.length === 1 ? providers[0] : undefined;
  if (!provider) return back(wanted ? "Ce moyen de paiement n'est pas disponible pour le moment." : "Choisissez un moyen de paiement.");
  try {
    // Chaque prestataire a son propre connecteur ; seuls ceux marqués « prêts » (vérification officielle) arrivent ici.
    if (provider.id !== "saspay") return back("Ce moyen de paiement n'est pas disponible pour le moment.");
    const url = await startPlanCheckout(profile, plan, origin);
    return NextResponse.redirect(url, 303);
  } catch (e) {
    return back(e instanceof SasPayError ? e.message : "Paiement impossible pour le moment. Réessayez.");
  }
});
