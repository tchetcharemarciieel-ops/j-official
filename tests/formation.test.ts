import { describe, expect, it } from "vitest";
import { FORMATION, formationFor } from "@/lib/formation";
import { visualFor } from "@/lib/formation-visuals";
import type { AppSpec } from "@/lib/spec";

const clients = {
  key: "clients", label: "Client", labelPlural: "Clients", icon: "👤", description: "Vos clientes.", permissions: {},
  fields: [
    { key: "nom", label: "Nom", type: "text", required: true, showInTable: true },
    { key: "statut", label: "Statut", type: "select", options: ["Nouveau", "Fidèle"], required: false, showInTable: true },
  ],
};
const spec = {
  name: "Mon salon", sector: "services", description: "", welcome: "", automations: [],
  dashboard: [{ type: "count", label: "Clients", entity: "clients" }],
  entities: [clients],
} as unknown as AppSpec;

describe("formation par logiciel", () => {
  it("construit une leçon par table pour un logiciel sur mesure", () => {
    const own = formationFor(spec).find((m) => m.id === "logiciel")!;
    expect(own.title).toContain("Mon salon");
    const text = own.lessons[0]!.steps.join(" ");
    expect(text).toContain("Nom");
    expect(text).toContain("Nouveau, Fidèle");
    expect(own.lessons.some((l) => l.title.includes("tableau de bord"))).toBe(true);
  });
  it("utilise les leçons du type pour Shop, Bureau et Transport", () => {
    for (const m of ["shop", "bureau", "transport"] as const) expect(formationFor({ ...spec, module: m }).some((x) => x.id === m)).toBe(true);
  });
});

describe("illustrations de la formation", () => {
  const modules = (["shop", "bureau", "ecole", "transport", "imprimerie"] as const).flatMap((m) => formationFor({ ...spec, module: m }));
  const lessons = [...FORMATION, ...modules, ...formationFor(spec)].flatMap((m) => m.lessons);
  it("chaque leçon a une illustration, et chaque pastille renvoie à une étape existante", () => {
    for (const l of lessons) {
      const v = l.visual ?? visualFor(l.title);
      expect(v, `leçon sans illustration : ${l.title}`).toBeDefined();
      const pins = v!.blocks.map((b) => b.n).filter((n): n is number => typeof n === "number");
      for (const n of pins) expect(n, `${l.title} : pastille ${n}`).toBeLessThanOrEqual(l.steps.length);
      expect(new Set(pins).size, `${l.title} : pastilles en double`).toBe(pins.length);
    }
  });
  it("l'illustration d'un logiciel sur mesure montre ses vrais champs", () => {
    const own = formationFor(spec).find((m) => m.id === "logiciel")!.lessons[0]!;
    const labels = JSON.stringify(own.visual);
    expect(labels).toContain("Nom");
    expect(labels).toContain("Nouveau");
  });
});
