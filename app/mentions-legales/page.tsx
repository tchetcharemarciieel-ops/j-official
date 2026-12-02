import type { Metadata } from "next";
import { LegalPage, LEGAL_EDITOR } from "@/components/LegalPage";
import { getSite } from "@/lib/site";

export const metadata: Metadata = { title: "Mentions légales", description: "Éditeur, contact, hébergement et propriété intellectuelle de MiniSoft RCA." };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { contact, branding } = await getSite();
  const phone = contact.whatsapp || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";
  return (
    <LegalPage
      title="Mentions légales"
      intro={`Le site et la plateforme ${branding.name} permettent de créer des mini-logiciels de gestion pour les entreprises (commandes, stocks, clients, factures…).`}
      sections={[
        { title: "Éditeur du site et responsable de publication", paragraphs: [`${branding.name} est édité par ${LEGAL_EDITOR.name}, responsable de publication, ${LEGAL_EDITOR.city} (${LEGAL_EDITOR.country}).`], bullets: [<>E-mail : <a className="text-blue-700 underline" href={`mailto:${LEGAL_EDITOR.email}`}>{LEGAL_EDITOR.email}</a></>, phone ? `WhatsApp : ${phone}` : "Contact : formulaire « Présentez votre projet » de la page d'accueil"] },
        { title: "Hébergement et services techniques", paragraphs: ["Le site est hébergé chez Render (région Francfort, Allemagne). Les données (comptes, logiciels, fiches) sont stockées chez Supabase (région Francfort, Allemagne), qui assure aussi l'authentification. Les connexions se font en HTTPS."] },
        { title: "Propriété intellectuelle", paragraphs: ["La marque, le logo, le design, les textes et le code de la plateforme appartiennent à son éditeur. Toute reproduction sans autorisation est interdite.", "Les logiciels que vous créez, ainsi que les données que vous y saisissez, restent les vôtres."] },
        { title: "Responsabilité", paragraphs: ["Nous faisons le maximum pour que le service soit disponible et exact, sans pouvoir garantir une disponibilité permanente. Les propositions générées (plans de logiciel, textes, calculs) sont une aide : vérifiez-les avant de vous en servir pour une décision importante (comptabilité, santé, paie…).", "Les entreprises qui publient un menu en ligne ou un logiciel restent responsables de leur contenu (prix, produits, informations affichées) et de leurs obligations envers leurs propres clients."] },
        { title: "Données personnelles", paragraphs: ["Le détail des données collectées, de leur usage et de vos droits est dans la page « Confidentialité et cookies »."] },
        { title: "Liens externes", paragraphs: ["Le site peut renvoyer vers des sites tiers (par exemple un prestataire de paiement choisi par un restaurant). Leur contenu et leurs règles ne dépendent pas de nous."] },
      ]}
    />
  );
}
