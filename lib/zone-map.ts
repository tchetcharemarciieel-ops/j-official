/**
 * Dans un restaurant, un hôtel ou un garage, toucher un module (stock, commandes, clients…) doit
 * ouvrir la zone détaillée du plan (écran cuisine, ingrédients et stock, chambres…) et non un simple
 * tableau de données. Cette correspondance se fait sur le nom du module : aucune donnée n'est lue.
 */
export type ZoneLayout = "restaurant" | "hotel" | "garage";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function zoneForEntity(layout: ZoneLayout, e: { key: string; label?: string; labelPlural?: string }): string {
  const t = norm(`${e.key} ${e.label ?? ""} ${e.labelPlural ?? ""}`);
  const is = (re: RegExp) => re.test(t);
  if (layout === "garage") {
    if (is(/stock|piece|produit|article|inventaire|fournisseur/)) return "stock";
    if (is(/repar|atelier|vehicule|intervention|diagnostic|entretien/)) return "atelier";
    if (is(/client|rendez|accueil|devis|reception/)) return "accueil";
    return "bureau";
  }
  if (layout === "hotel") {
    if (is(/stock|produit|ingredient|article|inventaire|boisson|marchandise|recette|hygiene/)) return "cuisine";
    if (is(/commande|plat|menu|restaurant|table/)) return "restaurant";
    if (is(/chambre|logement|menage|reservation|sejour|hote|client|arrivee/)) return is(/chambre|logement|menage/) ? "chambres" : "reception";
    return "bureau";
  }
  // restaurant
  if (is(/stock|produit|ingredient|article|inventaire|boisson|marchandise/)) return "stock";
  if (is(/commande|plat|menu|cuisine|recette/)) return "cuisine";
  if (is(/reservation|table|salle|rendez|client/)) return "salle";
  if (is(/vente|caisse|paiement|encaiss|facture/)) return "caisse";
  return "bureau";
}

/**
 * Entrée du menu → vrai module du plan (zone + fonction) : « Commandes » ouvre les commandes (y compris celles
 * passées en ligne), « Ventes » le rapport de caisse, « Employés » le personnel, etc. Les données sont celles du plan,
 * pas un tableau à part.
 */
export type ModuleTarget = { zone: string; option?: string };
export function moduleForEntity(layout: ZoneLayout, e: { key: string; label?: string; labelPlural?: string }): ModuleTarget {
  const t = norm(`${e.key} ${e.label ?? ""} ${e.labelPlural ?? ""}`);
  const is = (re: RegExp) => re.test(t);
  if (layout === "restaurant") {
    if (is(/boisson|menu|plat|carte/)) return { zone: "caisse", option: "carte" };
    if (is(/ingredient|stock|produit|inventaire|marchandise|article/)) return { zone: "stock", option: "produits" };
    if (is(/commande/)) return { zone: "caisse", option: "commandes" };
    if (is(/facture|recu/)) return { zone: "caisse", option: "factures" };
    if (is(/vente|caisse|paiement|encaiss|recette/)) return { zone: "caisse", option: "rapport" };
    if (is(/depense|charge|achat/)) return { zone: "bureau", option: "finances" };
    if (is(/employe|personnel|equipe|staff/)) return { zone: "bureau", option: "personnel" };
    if (is(/reservation|table|client/)) return { zone: "salle", option: "reservations" };
  }
  if (layout === "hotel") {
    if (is(/reservation|sejour|arrivee/)) return { zone: "reception", option: "reservations" };
    if (is(/chambre|logement|menage/)) return { zone: "chambres" };
    if (is(/client|hote/)) return { zone: "reception", option: "clients" };
    if (is(/boisson|menu|plat|carte/)) return { zone: "restaurant", option: "carte" };
    if (is(/commande/)) return { zone: "restaurant", option: "commandes" };
    if (is(/ingredient|stock|produit|inventaire|marchandise|article/)) return { zone: "cuisine", option: "stock" };
    if (is(/facture|recu|paiement/)) return { zone: "reception", option: "paiements" };
    if (is(/vente|caisse|recette/)) return { zone: "restaurant", option: "caisse" };
    if (is(/depense|charge|achat/)) return { zone: "bureau", option: "finances" };
    if (is(/employe|personnel|equipe|staff/)) return { zone: "bureau", option: "personnel" };
  }
  return { zone: zoneForEntity(layout, e) };
}
