import { describe, expect, it } from "vitest";
import { runChecks } from "@/lib/checks";
import { clientFromJob, findClient, phoneKey, printClientStats, printJobsCsv, printMoney, printPeriodReport, printReport, printSettings, suggestPrice } from "@/lib/print/model";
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

describe("Imprimerie : clients enregistrés à chaque commande", () => {
  const job = (id: string, data: Record<string, unknown>, created = "2026-12-03T10:00:00Z") => ({ id, data, created_at: created, updated_at: created });
  it("reconnaît un client par son téléphone malgré les espaces et l'indicatif, sinon par son nom", () => {
    expect(phoneKey("+236 74 33 26 19")).toBe("74332619");
    expect(phoneKey("74332619")).toBe("74332619");
    const list = [{ id: "c1", data: { nom: "Marie Dupont", telephone: "74 33 26 19" } }, { id: "c2", data: { nom: "José" } }];
    expect(findClient(list, "Autre nom", "+23674332619")?.id).toBe("c1");
    expect(findClient(list, "jose")?.id).toBe("c2");
    expect(findClient(list, "Marie Dupont", "70 00 00 00")).toBeUndefined();
    expect(findClient(list, "Inconnu")).toBeUndefined();
  });
  it("prépare la fiche client d'un travail et refuse un nom trop court", () => {
    expect(clientFromJob({ client: "  Paul ", telephone: "70123456" })).toMatchObject({ nom: "Paul", telephone: "70123456", statut: "Actif" });
    expect(clientFromJob({ client: "P" })).toBeNull();
    expect(clientFromJob({ client: "Paul" })).not.toHaveProperty("telephone");
  });
  it("calcule par client le nombre de travaux, le payé, l'à retirer et signale ceux sans fiche", () => {
    const jobs = [
      job("1", { client: "Paul", telephone: "70123456", statut: "Retiré", prix: 500 }),
      job("2", { client: "Paul", telephone: "+236 70 12 34 56", statut: "Prêt", prix: 300 }, "2026-12-04T09:00:00Z"),
      job("3", { client: "Léa", statut: "Reçu" }),
    ];
    const stats = printClientStats(jobs, [{ id: "c1", data: { nom: "Paul", telephone: "70123456" } }]);
    const paul = stats.find((s) => s.nom === "Paul")!;
    expect(paul).toMatchObject({ count: 2, spent: 500, toCollect: 300, recordId: "c1" });
    expect(stats.find((s) => s.nom === "Léa")).toMatchObject({ count: 1, recordId: null });
    expect(stats).toHaveLength(2);
  });
});

describe("Imprimerie : rapport par période", () => {
  const now = new Date("2026-12-04T12:00:00");
  const j = (id: string, created: string, data: Record<string, unknown>) => ({ id, data, created_at: created, updated_at: created });
  const jobs = [
    j("1", "2026-12-04T09:00:00", { client: "Paul", statut: "Retiré", prix: 1000, copies: 2, pages: 5, couleur: "Couleur", origine: "En ligne (QR)" }),
    j("2", "2026-12-02T09:00:00", { client: "Léa", statut: "Prêt", prix: 400, copies: 1, pages: 10, couleur: "Noir et blanc", origine: "Comptoir" }),
    j("3", "2026-12-01T09:00:00", { client: "Paul", statut: "Retiré", prix: 0, copies: 1, pages: 1 }),
    j("4", "2026-10-01T09:00:00", { client: "Ancien", statut: "Retiré", prix: 9000, copies: 1, pages: 1 }),
    j("5", "2026-12-04T10:00:00", { client: "Zoé", statut: "Annulé", prix: 700, copies: 1, pages: 1 }),
  ];
  const exp = [{ data: { date: "2026-12-03", montant: 250, categorie: "Achats" } }, { data: { date: "2026-09-03", montant: 5000, categorie: "Loyer" } }];
  it("filtre les travaux et les dépenses selon la période", () => {
    const today = printPeriodReport(jobs, exp, "today", now);
    expect(today.total).toBe(2);
    expect(today.revenue).toBe(1000);
    expect(today.spent).toBe(0);
    const week = printPeriodReport(jobs, exp, "week", now);
    expect(week.revenue).toBe(1400);
    expect(week.spent).toBe(250);
    expect(week.result).toBe(1150);
    expect(week.toCollect).toBe(400);
    expect(week.unpriced).toBe(1);
    const all = printPeriodReport(jobs, exp, "all", now);
    expect(all.revenue).toBe(10400);
    expect(all.spent).toBe(5250);
  });
  it("donne panier moyen, pages, meilleurs clients et répartitions", () => {
    const w = printPeriodReport(jobs, exp, "week", now);
    expect(w.pages).toBe(10 + 10 + 1);
    expect(w.average).toBeCloseTo(1400 / 3);
    expect(w.topClients[0]).toMatchObject({ nom: "Paul", spent: 1000, jobs: 2 });
    expect(w.colors[0]![0]).toBeDefined();
    expect(Object.fromEntries(w.origins)).toMatchObject({ "QR code": 1 });
    expect(w.days).toHaveLength(7);
    expect(w.days.at(-1)!.revenue).toBe(1000);
    expect(w.expenseByCategory).toEqual([["Achats", 250]]);
  });
  it("exporte un CSV protégé des guillemets, lisible dans Excel", () => {
    const csv = printJobsCsv([j("9", "2026-12-04T09:00:00", { client: 'Ali "le grand"', statut: "Reçu" })]);
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv).toContain('"Ali ""le grand"""');
  });
});
