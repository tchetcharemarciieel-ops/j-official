/**
 * Illustrations de la formation : de petites maquettes d'écran (sans image à télécharger) dont les pastilles
 * orange numérotées correspondent aux étapes de la leçon. Elles montrent la forme de l'écran, pas les chiffres réels.
 */
export type VBlock =
  | { t: "input"; label: string; value?: string; n?: number }
  | { t: "text"; label: string; value: string; n?: number }
  | { t: "btn"; label: string; tone?: "primary" | "green" | "ghost"; n?: number }
  | { t: "btns"; items: string[]; n?: number }
  | { t: "chips"; items: string[]; active?: number; n?: number }
  | { t: "rows"; rows: [string, string?, ("ok" | "warn" | "bad")?][]; n?: number }
  | { t: "stats"; items: [string, string][]; n?: number }
  | { t: "bars"; values: number[]; labels?: string[]; n?: number }
  | { t: "qr"; label?: string; n?: number }
  | { t: "check"; items: [string, boolean][]; n?: number }
  | { t: "note"; text: string; tone?: "info" | "ok" | "warn"; n?: number }
  | { t: "file"; name: string; n?: number }
  | { t: "flow"; steps: string[]; active: number; n?: number };

export type Visual = { title: string; blocks: VBlock[] };

const NAV = (active: string): Extract<VBlock, { t: "chips" }> => ({ t: "chips", items: ["Accueil", "Logiciels", "Créer", "Données", "Aide"], active: ["Accueil", "Logiciels", "Créer", "Données", "Aide"].indexOf(active) });

/** Illustrations des leçons communes et des logiciels prêts à l'emploi, par titre de leçon. */
const BY_TITLE: Record<string, Visual> = {
  "Décrire son besoin": { title: "Créer un logiciel", blocks: [{ ...NAV("Créer"), n: 1 }, { t: "text", label: "Votre problème", value: "Je note mes ventes dans un cahier et je perds le fil de mon stock.", n: 2 }, { t: "btns", items: ["🎤 Dicter", "📷 Photo du cahier"], n: 3 }, { t: "btn", label: "Lancer l'analyse", tone: "primary", n: 4 }] },
  "Valider le plan": { title: "Votre plan", blocks: [{ t: "rows", rows: [["Combien de vendeurs ?", "2"], ["Vous gérez du stock ?", "Oui"]], n: 1 }, { t: "check", items: [["Ventes", true], ["Stock", true], ["Clients", true], ["Dettes", false]], n: 2 }, { t: "input", label: "Nom de l'entreprise", value: "Boutique Marie", n: 3 }, { t: "btn", label: "Générer le logiciel", tone: "primary" }, { t: "note", text: "✓ Contrôles automatiques réussis", tone: "ok", n: 4 }] },
  "Saisir au fil de la journée": { title: "Ventes", blocks: [{ t: "btn", label: "+ Ajouter une vente", tone: "green", n: 1 }, { t: "input", label: "Rechercher", value: "Client, produit ou date…", n: 2 }, { t: "stats", items: [["Ventes du jour", "45 000 FCFA"], ["Clients servis", "12"]], n: 3 }] },
  "Corriger une erreur sans tout casser": { title: "Fiche client", blocks: [{ t: "rows", rows: [["Modifié par Marie", "Aujourd'hui 10:12"], ["Créé par Paul", "Hier"]], n: 1 }, { t: "chips", items: ["Aperçu", "Versions", "Sauvegardes"], active: 1, n: 2 }, { t: "rows", rows: [["Version 5 · actuelle", "✓", "ok"], ["Version 4", "Restaurer"]] }] },
  "Inviter un collaborateur": { title: "Mon équipe", blocks: [{ t: "chips", items: ["Mes logiciels", "Mon équipe", "Abonnement"], active: 1, n: 1 }, { t: "input", label: "Adresse e-mail", value: "awa@exemple.com", n: 2 }, { t: "chips", items: ["Caissier", "Gérant", "Comptable"], active: 0 }, { t: "btn", label: "Envoyer l'invitation", tone: "primary" }, { t: "note", text: "Awa reçoit un lien, crée son compte et accède à son poste.", tone: "info", n: 3 }, { t: "note", text: "Le lien de publication seul ne donne jamais accès aux données.", tone: "warn", n: 4 }] },
  "Choisir les bons droits": { title: "Droits par poste", blocks: [{ t: "rows", rows: [["Caissier", "Caisse, Ventes"], ["Gérant", "Tout sauf Réglages"], ["Comptable", "Finances, Rapports"]], n: 1 }, { t: "rows", rows: [["Paul · Caissier", "Retirer l'accès", "bad"]], n: 2 }] },
  "Importer un fichier Excel ou CSV": { title: "Mes données · Importer", blocks: [{ t: "btn", label: "Importer un fichier", tone: "primary", n: 1 }, { t: "file", name: "clients.xlsx · 128 lignes" }, { t: "rows", rows: [["Colonne « Nom client »", "→ Nom"], ["Colonne « Tél »", "→ Téléphone"]], n: 2 }, { t: "note", text: "2 lignes à corriger : téléphone manquant.", tone: "warn", n: 3 }, { t: "btn", label: "Confirmer l'import", tone: "green" }, { t: "note", text: "Gardez une copie de votre fichier d'origine.", tone: "info", n: 4 }] },
  "Demander une modification": { title: "Modifier avec l'assistant", blocks: [{ t: "text", label: "Votre demande", value: "Ajoute un champ téléphone aux clients", n: 1 }, { t: "rows", rows: [["Avant", "Nom · E-mail"], ["Après", "Nom · E-mail · Téléphone ✚", "ok"]], n: 2 }, { t: "btn", label: "Appliquer la modification", tone: "green" }, { t: "note", text: "Utilise des crédits, remboursés si la modification échoue.", tone: "info", n: 3 }] },
  "Publier votre logiciel": { title: "Publication", blocks: [{ t: "check", items: [["Ventes testées avec des données d'essai", true], ["Clients testés", true], ["Rapports testés", true]], n: 1 }, { t: "btn", label: "Publier", tone: "primary", n: 2 }, { t: "input", label: "Lien permanent", value: "minisoft.site/apps/ma-boutique" }, { t: "note", text: "Invitez ensuite vos collaborateurs depuis « Mon équipe ».", tone: "info", n: 3 }] },
  "Lire les statistiques": { title: "Statistiques", blocks: [{ t: "chips", items: ["Mes logiciels", "Statistiques", "Aide"], active: 1, n: 1 }, { t: "bars", values: [4, 6, 5, 8, 7, 9, 10], labels: ["L", "M", "M", "J", "V", "S", "D"], n: 2 }, { t: "btn", label: "Sauvegarder mon logiciel", tone: "ghost", n: 3 }] },

  "Encaisser avec la caisse": { title: "Caisse", blocks: [{ t: "rows", rows: [["Pain × 2", "1 000"], ["Lait × 1", "1 500"]], n: 1 }, { t: "btn", label: "Payer 2 500 FCFA", tone: "green" }, { t: "rows", rows: [["Reçu n° R-0042", "Imprimer", "ok"]], n: 2 }, { t: "rows", rows: [["Stock Pain", "48 → 46"]], n: 3 }] },
  "Suivre le stock et les alertes": { title: "Stock", blocks: [{ t: "rows", rows: [["Riz 25 kg", "Stock 40 · seuil 10"], ["Huile 5 L", "Stock 6 · seuil 10", "warn"]], n: 1 }, { t: "note", text: "⚠ Huile 5 L : stock bas, pensez à commander.", tone: "warn", n: 2 }, { t: "btn", label: "+ Réception de marchandises", tone: "green", n: 3 }] },
  "Ouvrir la boutique en ligne": { title: "Boutique en ligne", blocks: [{ t: "btn", label: "Publier", tone: "primary", n: 1 }, { t: "qr", label: "minisoft.site/shop/ma-boutique", n: 2 }, { t: "rows", rows: [["Commande n° 12 · Awa", "À préparer", "warn"]], n: 3 }] },

  "Clients et projets": { title: "Projets", blocks: [{ t: "rows", rows: [["Société Alpha", "2 projets"]], n: 1 }, { t: "rows", rows: [["Site web", "70 % · 15 déc."], ["Logo", "100 % · terminé", "ok"]], n: 2 }] },
  "Agenda et équipe": { title: "Agenda", blocks: [{ t: "rows", rows: [["Lun 09:00", "Réunion équipe"], ["Mar 14:30", "Rendez-vous client"]], n: 1 }, { t: "rows", rows: [["Awa", "Commerciale"], ["Paul", "Comptable"]], n: 2 }] },
  "Devis et factures PDF": { title: "Facturation", blocks: [{ t: "flow", steps: ["Devis", "Validé", "Facture"], active: 1, n: 1 }, { t: "btn", label: "⬇ Télécharger le PDF", tone: "primary", n: 2 }] },

  "Préparer l'année": { title: "Réglages de l'école", blocks: [{ t: "input", label: "Année scolaire", value: "2026-2027", n: 1 }, { t: "rows", rows: [["6e A", "Maths · Dupont · coef 4"], ["6e A", "Français · Koné · coef 4"]], n: 2 }, { t: "rows", rows: [["Frais 6e", "150 000 FCFA"]], n: 3 }] },
  "Inscrire un élève": { title: "Élèves · Inscrire", blocks: [{ t: "input", label: "Élève, classe et parent", value: "Awa K. · 6e A · Mme Koné", n: 1 }, { t: "note", text: "Matricule 2026-0042 et facture des frais créés.", tone: "ok", n: 2 }, { t: "note", text: "Même téléphone : le parent est réutilisé.", tone: "info", n: 3 }] },
  "Notes, moyennes et bulletins": { title: "Notes", blocks: [{ t: "rows", rows: [["Devoir 1 · 6e A", "24 notes saisies"]], n: 1 }, { t: "stats", items: [["Moyenne classe", "12,4 / 20"], ["Rang d'Awa", "3e"]], n: 2 }, { t: "btn", label: "⬇ Bulletin PDF", tone: "primary", n: 3 }] },
  "Présences et parents": { title: "Présences", blocks: [{ t: "rows", rows: [["Awa K.", "Présente", "ok"], ["Paul M.", "Absent", "bad"]], n: 1 }, { t: "note", text: "Le parent de Paul est prévenu de l'absence.", tone: "info" }, { t: "input", label: "Compte du parent relié", value: "mme.kone@exemple.com", n: 2 }] },
  "Paiements et impayés": { title: "Finances", blocks: [{ t: "btn", label: "Encaisser 50 000 FCFA", tone: "green", n: 1 }, { t: "rows", rows: [["Reçu n° 0128", "PDF", "ok"], ["Solde restant", "100 000 FCFA", "warn"]], n: 2 }, { t: "btn", label: "⬇ Exporter les impayés (Excel)", tone: "ghost", n: 3 }] },

  "Créer et attribuer une commande": { title: "Nouvelle livraison", blocks: [{ t: "input", label: "Départ → arrivée", value: "Marché central → PK5", n: 1 }, { t: "stats", items: [["Tarif calculé", "3 500 FCFA"]], n: 2 }, { t: "rows", rows: [["Livreur", "Jean"], ["Véhicule", "Moto 02"]], n: 3 }] },
  "Application livreur": { title: "Mes livraisons", blocks: [{ t: "rows", rows: [["Livraison n° 18", "À livrer", "warn"]], n: 1 }, { t: "flow", steps: ["Prise", "En route", "Livré"], active: 1, n: 2 }] },
  "Suivi public des colis": { title: "Suivi d'un colis", blocks: [{ t: "qr", label: "minisoft.site/suivi/…", n: 1 }, { t: "input", label: "N° de commande", value: "LIV-2026-0018", n: 2 }, { t: "flow", steps: ["Reçu", "En route", "Livré"], active: 1 }] },

  "Recevoir des fichiers par QR code": { title: "Travaux · QR code", blocks: [{ t: "qr", label: "Affichez-le au comptoir", n: 1 }, { t: "file", name: "cv-awa.pdf · 2 copies · couleur", n: 2 }, { t: "rows", rows: [["IMP-K4M7ZP · Awa", "Reçu", "warn"]], n: 3 }] },
  "Traiter un travail": { title: "Travaux · à traiter", blocks: [{ t: "flow", steps: ["Reçu", "Impression", "Prêt", "Retiré"], active: 1, n: 1 }, { t: "input", label: "Pages par copie → prix", value: "10 pages → 1 000 FCFA", n: 2 }, { t: "btn", label: "⬇ Télécharger le fichier", tone: "ghost", n: 3 }] },
  "Vos clients enregistrés": { title: "Clients", blocks: [{ t: "note", text: "Chaque commande enregistre son client.", tone: "ok", n: 1 }, { t: "rows", rows: [["Awa Koné", "3 travaux · 4 000 payés"], ["Paul Mbaye", "1 travail"]], n: 2 }, { t: "btns", items: ["📞 Appeler", "💬 WhatsApp"], n: 3 }] },
  "Lire les rapports": { title: "Rapports", blocks: [{ t: "chips", items: ["Aujourd'hui", "7 jours", "30 jours", "Tout"], active: 1, n: 1 }, { t: "stats", items: [["Recettes", "4 300 FCFA"], ["Dépenses", "2 500 FCFA"]], n: 2 }, { t: "bars", values: [0, 1, 0, 2, 3, 1, 4], labels: ["L", "M", "M", "J", "V", "S", "D"], n: 3 }] },
};

export function visualFor(title: string): Visual | undefined {
  return BY_TITLE[title];
}

const SAMPLE: Record<string, string> = { money: "25 000", date: "05/12/2026", number: "12", phone: "70 12 34 56", email: "nom@exemple.com", longtext: "Une remarque…", text: "…" };

/** Maquette d'une table d'un logiciel sur mesure : menu, formulaire avec ses vrais champs, bouton d'ajout. */
export function entityVisual(entity: { labelPlural: string; fields: { label: string; type: string; options?: string[] }[] }): Visual {
  const fields = entity.fields.slice(0, 3);
  return {
    title: entity.labelPlural,
    blocks: [
      { t: "chips", items: ["Tableau de bord", entity.labelPlural, "Autres…"], active: 1, n: 1 },
      ...fields.map((f, i): VBlock => ({ t: "input", label: f.label, value: f.type === "select" && f.options?.length ? f.options[0] : f.type === "boolean" ? "✓ Oui" : (SAMPLE[f.type] ?? "…"), n: i === 0 ? 2 : undefined })),
      { t: "btn", label: "Ajouter", tone: "green" },
    ],
  };
}

/** Maquette du tableau de bord : les vrais indicateurs du logiciel. */
export function dashboardVisual(labels: string[]): Visual {
  return { title: "Tableau de bord", blocks: [{ t: "stats", items: labels.slice(0, 4).map((l): [string, string] => [l.slice(0, 28), "…"]), n: 1 }, { t: "bars", values: [3, 5, 4, 7, 6, 8, 9], n: 2 }] };
}
