import { describe, expect, it } from "vitest";
import { runChecks } from "@/lib/checks";
import { printMoney, printReport, printSettings, suggestPrice } from "@/lib/print/model";
import { printSpec } from "@/lib/print/spec";
import { appSpecSchema } from "@/lib/spec";
import { validateRecord } from "@/lib/records";

describe("MiniSoft Imprimerie : logiciel dédié", () => {
  const spec = printSpec("Copy Bangui");
  it("produit une spécification valide, du module imprimerie, sans échec de contrôle", () => {
    expect(appSpecSchema.safeParse(spec).success).toBe(true);
    expect(spec.module).toBe("imprimerie");
    expect(spec.entities.map((e) => e.key)).toEqual(expect.arrayContaining(["impressions", "clients", "depenses", "produits", "reglages"]));
    expect(runChecks(spec).filter((c) => c.status === "fail")).toEqual([]);
  });
  it("lit les réglages avec des valeurs par défaut et refuse un logo qui n'est pas une image", () => {
    expect(printSettings(undefined)).toMatchObject({ devise: "XAF", prix_nb: null, logo: null });
    expect(printSettings({ devise: "XXX", prix_nb: -4, logo: "javascript:alert(1)" })).toMatchObject({ devise: "XAF", prix_nb: null, logo: null });
    expect(printSettings({ devise: "EUR", prix_couleur: 0.5, logo: "data:image/png;base64,AAAA" })).toMatchObject({ devise: "EUR", prix_couleur: 0.5, logo: "data:image/png;base64,AAAA" });
  });
  it("valide les réglages côté serveur (logo image uniquement, prix non arrondis)", () => {
    const e = spec.entities.find((x) => x.key === "reglages")!;
    expect(validateRecord(e, { logo: "https://exemple.org/x.png" }).ok).toBe(false);
    const ok = validateRecord(e, { logo: "data:image/png;base64,AAAA", prix_nb: 0.25, devise: "EUR" });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.data.prix_nb).toBe(0.25);
    expect(validateRecord(e, { devise: "BTC" }).ok).toBe(false);
  });
  it("calcule le prix conseillé : pages × copies × tarif, vide s'il manque une donnée", () => {
    const s = { prix_nb: 50, prix_couleur: 200 };
    expect(suggestPrice({ pages: 10, copies: 3, couleur: "Noir et blanc" }, s)).toBe(1500);
    expect(suggestPrice({ pages: 2, copies: 1, couleur: "Couleur" }, s)).toBe(400);
    expect(suggestPrice({ copies: 1, couleur: "Couleur" }, s)).toBeNull();
    expect(suggestPrice({ pages: 5, copies: 1, couleur: "Couleur" }, { prix_nb: 50, prix_couleur: null })).toBeNull();
    expect(suggestPrice({ pages: 0, copies: 1 }, s)).toBeNull();
  });
  it("formate les montants selon la devise", () => {
    expect(printMoney(1500, "XAF")).toBe("1 500 FCFA");
    expect(printMoney(null)).toBe("—");
    expect(printMoney(2.5, "EUR")).toMatch(/2,50 €/);
  });
  it("rapport : recettes des travaux prêts ou retirés, dépenses, résultat, par statut", () => {
    const now = new Date("2026-12-03T10:00:00Z");
    const job = (statut: string, prix: number | null, created: string) => ({ id: statut + created, data: { statut, prix }, created_at: created, updated_at: created });
    const r = printReport([job("Reçu", 100, "2026-12-03T08:00:00Z"), job("Prêt", 300, "2026-12-02T08:00:00Z"), job("Retiré", 700, "2026-11-20T08:00:00Z"), job("Annulé", 900, "2026-12-03T09:00:00Z")], [{ data: { montant: 250 } }], now);
    expect(r.revenue).toBe(1000);
    expect(r.unpaidReady).toBe(300);
    expect(r.spent).toBe(250);
    expect(r.result).toBe(750);
    expect(r.byStatus).toMatchObject({ Reçu: 1, Prêt: 1, Retiré: 1, Annulé: 1 });
    expect(r.today).toBe(2);
    expect(Object.keys(r.perDay)).toHaveLength(7);
    expect(r.perDay["2026-12-03"]).toBe(2);
  });
});
