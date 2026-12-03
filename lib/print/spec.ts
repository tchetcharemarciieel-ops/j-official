import { composeSpec, SECTORS } from "../generator";
import { getModuleFor } from "../module-variants";
import type { AppSpec, Entity } from "../spec";
import { PRINT_CURRENCIES, PRINT_SETTINGS_ENTITY } from "./model";

const field = (key: string, label: string, type: Entity["fields"][number]["type"], extra: Partial<Entity["fields"][number]> = {}) => ({ key, label, type, required: false, showInTable: true, ...extra });

/** Fiche unique des réglages de l'imprimerie (adresse, devise, tarifs…). Gérée par la page « Réglages », pas par les listes. */
const settingsEntity: Entity = {
  key: PRINT_SETTINGS_ENTITY,
  label: "Réglage",
  labelPlural: "Réglages",
  icon: "⚙️",
  description: "Réservé : les réglages de l'imprimerie se modifient dans la page « Réglages ».",
  fields: [
    field("adresse", "Adresse", "text"),
    field("telephone", "Téléphone", "phone"),
    field("devise", "Devise", "select", { options: Object.keys(PRINT_CURRENCIES) }),
    field("prix_nb", "Prix d'une page noir et blanc", "number"),
    field("prix_couleur", "Prix d'une page couleur", "number"),
    field("message", "Message d'accueil", "longtext", { showInTable: false }),
    field("logo", "Logo", "longtext", { showInTable: false }),
  ],
  permissions: {},
};

/** Spécification de MiniSoft Imprimerie : travaux, clients, dépenses et produits, avec une interface dédiée. */
export function printSpec(name: string, primary = "#16a34a"): AppSpec {
  const sector = SECTORS.imprimerie!;
  const base = composeSpec({
    source: "rules",
    businessName: name,
    sector: "imprimerie",
    sectorLabel: sector.label,
    mainProblem: "Fichiers reçus des clients par QR code, options d'impression, avancement et retrait.",
    causes: [],
    solutions: [],
    manualTasks: [],
    dataToKeep: [],
    users: "",
    automations: [],
    limits: [],
    questions: [],
    features: ["impressions", "clients", "depenses", "produits"].map((id) => ({ id, title: getModuleFor(id, "imprimerie")!.title, description: "", selected: true })),
  });
  return {
    ...base,
    name,
    module: "imprimerie",
    theme: { ...base.theme, primary },
    entities: [...base.entities, settingsEntity],
    workspace: { enabled: false, layout: "services", title: "", stations: [], hiddenEntities: [] },
  };
}
