import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { getSite } from "@/lib/site";

export const metadata: Metadata = { title: "Confidentialité et cookies", description: "Données collectées par MiniSoft RCA, finalités, conservation, vos droits et cookies." };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { contact } = await getSite();
  const mail = contact.email ? <a className="text-blue-700 underline" href={`mailto:${contact.email}`}>{contact.email}</a> : "le contact indiqué dans les mentions légales";
  return (
    <LegalPage
      title="Confidentialité et cookies"
      intro="Voici, simplement, quelles données nous recevons, pourquoi, avec qui elles sont partagées, combien de temps elles sont gardées et comment exercer vos droits. Nous ne vendons aucune donnée."
      sections={[
        { title: "Qui est responsable ?", paragraphs: ["Pour les comptes et l'usage de la plateforme, le responsable est l'éditeur de MiniSoft RCA.", "Pour les données que votre entreprise saisit dans son logiciel (clients, commandes, employés, élèves…), c'est votre entreprise qui décide de leur usage : MiniSoft RCA les héberge et les traite uniquement pour faire fonctionner votre logiciel."] },
        { title: "Données que nous recevons", bullets: ["Compte : nom, adresse e-mail, mot de passe (conservé sous forme protégée par le service d'authentification, jamais lisible), nom de l'entreprise.", "Votre logiciel : les fiches que vous ou votre équipe saisissez, les rôles et accès de l'équipe, les versions et sauvegardes.", "Menu en ligne : le contenu d'une commande, le numéro de table, les paiements enregistrés et le suivi, ainsi que le pseudo et les scores des jeux MiniPlay.", "Formulaires de contact : nom, coordonnées et message envoyés.", "Journaux techniques de sécurité (connexions, actions sensibles, limites de requêtes) pour protéger le service."] },
        { title: "Pourquoi (finalités)", bullets: ["Créer, faire fonctionner, modifier et protéger votre logiciel.", "Vous connecter, envoyer les e-mails de vérification et de récupération de mot de passe.", "Répondre à vos demandes et vous aider.", "Prévenir les abus et la fraude, et améliorer le service."] },
        { title: "Analyse par intelligence artificielle", paragraphs: ["Quand vous demandez une analyse ou une modification par IA, le texte de votre besoin (et les fichiers que vous joignez) est envoyé à un fournisseur d'IA pour produire le plan du logiciel. Ne saisissez pas d'informations sensibles inutiles (mots de passe, pièces d'identité, données de santé)."] },
        { title: "Avec qui les données sont partagées", bullets: ["Render : hébergement du site (Allemagne).", "Supabase : base de données, authentification et e-mails de compte (Allemagne).", "Fournisseurs d'IA : uniquement pour les analyses demandées.", "Prestataire d'e-mails : pour l'envoi des codes de vérification, quand il est activé.", "Prestataire de paiement : seulement si un restaurant active le paiement en ligne pour ses clients."] },
        { title: "Durée de conservation", paragraphs: ["Vos données sont gardées tant que votre compte existe. Après suppression du compte ou sur demande, elles sont effacées, sous réserve des sauvegardes techniques (supprimées ensuite) et des obligations légales."] },
        { title: "Vos droits", paragraphs: [<>Vous pouvez demander l&apos;accès à vos données, leur correction, leur suppression, leur export, ou vous opposer à un usage, en écrivant à {mail}. Nous répondons dans un délai raisonnable. Le propriétaire d&apos;un logiciel peut aussi corriger ou supprimer lui-même les fiches de son entreprise.</>] },
        { title: "Cookies et stockage sur l'appareil", bullets: ["Cookies de session : indispensables pour rester connecté. Sans eux, la connexion ne fonctionne pas.", "Stockage local de l'appareil : préférences (son et pseudo de MiniPlay, scores personnels), panier et lien de suivi des commandes, fonctionnement hors connexion.", "Nous n'utilisons aucun cookie publicitaire ni outil de mesure d'audience d'un tiers sur ce site."] },
        { title: "Sécurité", paragraphs: ["Connexions chiffrées (HTTPS), données séparées par entreprise, droits d'accès par rôle vérifiés sur le serveur, codes à usage limité, protection contre les essais répétés. Aucun système n'est infaillible : en cas de problème de sécurité concernant vos données, nous vous informerons."] },
        { title: "Modifications", paragraphs: ["Cette page peut évoluer avec le service. La date de mise à jour est indiquée en haut."] },
      ]}
    />
  );
}
