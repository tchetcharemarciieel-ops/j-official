import { describe, expect, it } from "vitest";
import { checkFileMeta, matchesSignature, newPrintReference, parsePrintIntake, safeFileName, PRINT_MAX_BYTES } from "@/lib/print/model";

const bytes = (...b: number[]) => new Uint8Array([...b, 0, 0, 0, 0]);

describe("Imprimerie : fichiers", () => {
  it("accepte les formats d'impression courants et refuse les autres", () => {
    for (const n of ["a.pdf", "b.PNG", "c.jpeg", "d.docx", "e.xlsx", "f.txt"]) expect(checkFileMeta(n, 1000).ok).toBe(true);
    for (const n of ["virus.exe", "page.html", "script.js", "archive.zip", "sans-extension"]) expect(checkFileMeta(n, 1000).ok).toBe(false);
  });
  it("refuse un fichier vide ou trop lourd", () => {
    expect(checkFileMeta("a.pdf", 0).ok).toBe(false);
    expect(checkFileMeta("a.pdf", PRINT_MAX_BYTES + 1).ok).toBe(false);
    expect(checkFileMeta("a.pdf", PRINT_MAX_BYTES).ok).toBe(true);
  });
  it("vérifie la signature : un exécutable renommé en .pdf est refusé", () => {
    expect(matchesSignature("pdf", bytes(0x25, 0x50, 0x44, 0x46))).toBe(true);
    expect(matchesSignature("pdf", bytes(0x4d, 0x5a))).toBe(false);
    expect(matchesSignature("jpg", bytes(0xff, 0xd8, 0xff))).toBe(true);
    expect(matchesSignature("png", bytes(0x89, 0x50, 0x4e, 0x47))).toBe(true);
    expect(matchesSignature("docx", bytes(0x50, 0x4b, 0x03, 0x04))).toBe(true);
    expect(matchesSignature("doc", bytes(0xd0, 0xcf, 0x11, 0xe0))).toBe(true);
    expect(matchesSignature("txt", new Uint8Array([104, 105, 0]))).toBe(false);
    expect(matchesSignature("txt", new Uint8Array([104, 105, 10]))).toBe(true);
  });
  it("nettoie le nom de fichier", () => {
    expect(safeFileName("../../Mon CV été.PDF")).toBe("Mon_CV_ete.pdf");
    expect(safeFileName("....pdf")).toBe("fichier.pdf");
    expect(safeFileName("a".repeat(200) + ".pdf").length).toBeLessThanOrEqual(64);
  });
  it("génère un n° de travail lisible", () => {
    expect(newPrintReference()).toMatch(/^IMP-[A-Z2-9]{6}$/);
    expect(newPrintReference(() => 0)).toBe("IMP-AAAAAA");
  });
});

describe("Imprimerie : formulaire public", () => {
  it("applique des valeurs par défaut sûres", () => {
    const r = parsePrintIntake({ client: "Awa" });
    expect(r).toMatchObject({ ok: true, data: { client: "Awa", telephone: null, copies: 1, couleur: "Noir et blanc", recto_verso: "Recto seul", format: "A4", finition: "Aucune" } });
  });
  it("garde des options valides et ignore les valeurs inventées", () => {
    const r = parsePrintIntake({ client: "Awa", telephone: "+236 70 00 00 00", copies: "3", couleur: "Couleur", recto_verso: "Recto-verso", format: "Poster", finition: "Relié" });
    expect(r).toMatchObject({ ok: true, data: { telephone: "+236 70 00 00 00", copies: 3, couleur: "Couleur", recto_verso: "Recto-verso", format: "A4", finition: "Relié" } });
  });
  it("refuse nom vide, copies hors limites et téléphone invalide", () => {
    expect(parsePrintIntake({ client: " " }).ok).toBe(false);
    expect(parsePrintIntake({ client: "Awa", copies: 0 }).ok).toBe(false);
    expect(parsePrintIntake({ client: "Awa", copies: 5000 }).ok).toBe(false);
    expect(parsePrintIntake({ client: "Awa", copies: 2.5 }).ok).toBe(false);
    expect(parsePrintIntake({ client: "Awa", telephone: "abc" }).ok).toBe(false);
  });
});

import { composeSpec, diagnoseWithRules, SECTORS } from "@/lib/generator";
import { TEMPLATES } from "@/lib/templates";
import { layoutForSector } from "@/lib/workspace";

describe("Imprimerie : secteur et logiciel généré", () => {
  it("est reconnue par le système de règles et propose le module des travaux d'impression", () => {
    const d = diagnoseWithRules({ problem: "J'ai une imprimerie : les clients m'envoient leurs fichiers par WhatsApp et j'oublie les options d'impression." });
    expect(d.sector).toBe("imprimerie");
    expect(d.features.find((f) => f.id === "impressions")?.selected).toBe(true);
  });
  it("génère un logiciel avec la table « impressions » et ses statuts", () => {
    const t = TEMPLATES.find((x) => x.id === "imprimerie")!;
    const spec = composeSpec({ ...diagnoseWithRules({ problem: "imprimerie copy-shop photocopie" }), businessName: "Copy Bangui" });
    expect(SECTORS.imprimerie).toBeTruthy();
    const e = spec.entities.find((x) => x.key === "impressions")!;
    expect(e.fields.find((f) => f.key === "statut")?.options).toEqual(["Reçu", "En impression", "Prêt", "Retiré", "Annulé"]);
    expect(t.build().entities.some((x) => x.key === "impressions")).toBe(true);
    expect(layoutForSector("imprimerie")).toBe("bureau");
  });
});
