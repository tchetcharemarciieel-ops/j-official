import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { CREDIT_COSTS } from "@/lib/config";

export const metadata: Metadata = { title: "Conditions d'utilisation", description: "Règles d'utilisation de MiniSoft RCA : compte, formules, données, responsabilités." };

export default function Page() {
  return (
    <LegalPage
      title="Conditions d'utilisation"
      intro="En créant un compte ou en utilisant MiniSoft RCA, vous acceptez les règles ci-dessous. Elles sont écrites pour être comprises sans jargon."
      sections={[
        { title: "Le service", paragraphs: ["MiniSoft RCA permet de décrire son activité et d'obtenir un mini-logiciel de gestion en ligne, de le modifier, de le partager avec son équipe et, selon la formule, de le publier."] },
        { title: "Votre compte", bullets: ["Les informations données à l'inscription doivent être exactes.", "Vous êtes responsable de votre mot de passe et de ce qui est fait avec votre compte ; ne le partagez pas, invitez plutôt vos employés avec leurs propres accès.", "Prévenez-nous en cas d'utilisation suspecte."] },
        { title: "Formules, crédits et prix", paragraphs: [`La formule Découverte est gratuite, avec des crédits mensuels, un logiciel, un utilisateur et sans publication. Une analyse coûte ${CREDIT_COSTS.diagnose} crédits et une modification ${CREDIT_COSTS.modify} crédits ; les crédits d'une opération en échec sont remboursés.`, "Les prix des formules payantes sont indiqués en francs CFA dans votre espace. Le paiement en ligne n'est pas encore disponible : aucun prélèvement n'est effectué automatiquement, et le passage à une formule payante se fait avec l'équipe MiniSoft RCA, sans engagement caché."] },
        { title: "Utilisation acceptable", bullets: ["Pas d'activité illégale, de fraude, de contenu haineux ou portant atteinte aux droits d'autrui.", "Pas de tentative de piratage, de surcharge ou de contournement des limites du service.", "Pas de saisie de données que vous n'avez pas le droit de traiter.", "Dans MiniPlay, un pseudonyme respectueux ; les pseudos injurieux sont refusés."] },
        { title: "Vos données et vos contenus", paragraphs: ["Vos données restent les vôtres. Nous y accédons seulement pour faire fonctionner le service, vous aider à votre demande ou protéger la sécurité. Vous pouvez exporter vos fiches et demander la suppression de votre compte.", <>Le détail figure dans la page <Link className="text-blue-700 underline" href="/confidentialite">Confidentialité et cookies</Link>.</>] },
        { title: "Propositions générées par l'IA", paragraphs: ["Les plans, textes et calculs proposés sont une aide à la décision, pas un conseil professionnel (comptable, juridique, médical, scolaire). Vérifiez-les avant de vous y fier. Vous restez responsable de l'usage que vous faites du logiciel."] },
        { title: "Disponibilité et évolutions", paragraphs: ["Nous cherchons à garder le service disponible mais ne pouvons pas promettre l'absence d'interruption. Des fonctions peuvent évoluer ; en cas de changement important, nous le signalons."] },
        { title: "Responsabilité", paragraphs: ["Dans la limite permise par la loi, MiniSoft RCA n'est pas responsable des pertes indirectes (perte de revenus, d'opportunités) ni des erreurs venant de données mal saisies, d'un accès partagé ou d'un usage non conforme. Cela ne limite pas les droits que la loi vous garantit."] },
        { title: "Suspension et fin du compte", paragraphs: ["Vous pouvez arrêter d'utiliser le service et demander la suppression de votre compte à tout moment. Nous pouvons suspendre un compte en cas d'abus ou de non-respect de ces règles, en vous expliquant la raison lorsque c'est possible."] },
        { title: "Modifications et droit applicable", paragraphs: ["Ces conditions peuvent être mises à jour ; la date est indiquée en haut de la page et l'usage continu du service vaut acceptation. Elles sont soumises au droit applicable en République centrafricaine, sous réserve des dispositions impératives qui s'imposent à vous ou à nous."] },
      ]}
    />
  );
}
