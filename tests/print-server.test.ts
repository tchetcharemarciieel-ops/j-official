import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

type Row = { id: string; project_id: string; entity: string; is_demo: boolean; created_by: string; data: Record<string, unknown>; updated_at: string };
const stored = new Map<string, Uint8Array>();
const rows: Row[] = [];
let failInsert = false;

function chain(filters: [string, unknown][] = []) {
  const c = {
    eq: (k: string, v: unknown) => chain([...filters, [k, v]]),
    in: () => c,
    lt: () => c,
    not: () => c,
    limit: () => c,
    maybeSingle: async () => {
      const hit = rows.find((r) => filters.every(([k, v]) => (k === "data->>suivi" ? r.data.suivi === v : (r as unknown as Record<string, unknown>)[k] === v)));
      return { data: hit ? { data: hit.data, updated_at: hit.updated_at } : null };
    },
    then: (res: (v: { data: unknown[] }) => unknown) => Promise.resolve({ data: rows.filter((r) => filters.every(([k, v]) => (r as unknown as Record<string, unknown>)[k] === v)).map((r) => ({ id: r.id, data: r.data })) }).then(res),
  };
  return c;
}
vi.mock("@/lib/supabase/admin", () => ({
  adminClient: () => ({
    storage: { from: () => ({ upload: async (p: string, b: Uint8Array) => { stored.set(p, b); return { error: null }; }, remove: async (ps: string[]) => { ps.forEach((p) => stored.delete(p)); return { error: null }; } }) },
    from: () => ({
      insert: async (row: Omit<Row, "updated_at">) => { if (failInsert) return { error: { message: "x" } }; rows.push({ ...row, updated_at: new Date().toISOString() }); return { error: null }; },
      select: () => chain(),
      update: () => chain(),
    }),
  }),
}));

import { submitPrint, trackPrint, type PrintCtx } from "@/lib/print/public";

const ctx = { project: { id: "p1", owner_id: "owner-1" }, name: "Copy Bangui", primary: "#16a34a", demo: false } as unknown as PrintCtx;
const pdf = (name = "cv.pdf") => new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34])], name, { type: "application/pdf" });

beforeEach(() => { stored.clear(); rows.length = 0; failInsert = false; });

describe("Imprimerie : réception d'un fichier", () => {
  it("stocke le fichier en privé, crée le travail « Reçu » au nom du propriétaire et renvoie un jeton de suivi", async () => {
    const r = await submitPrint(ctx, { client: "Awa", copies: "2", couleur: "Couleur" }, pdf());
    expect(r.reference).toMatch(/^IMP-/);
    expect(r.token.length).toBeGreaterThanOrEqual(20);
    expect(stored.size).toBe(1);
    const row = rows[0]!;
    expect(row).toMatchObject({ project_id: "p1", entity: "impressions", is_demo: false, created_by: "owner-1" });
    expect(row.data).toMatchObject({ client: "Awa", copies: 2, couleur: "Couleur", statut: "Reçu", reference: r.reference, suivi: r.token });
    expect([...stored.keys()][0]).toMatch(/^p1\/[0-9a-f-]{36}\/cv\.pdf$/);
  });
  it("refuse un faux PDF, un format interdit et un nom manquant, sans rien stocker", async () => {
    await expect(submitPrint(ctx, { client: "Awa" }, new File([new Uint8Array([0x4d, 0x5a, 0, 0])], "virus.pdf"))).rejects.toThrow(/contenu/);
    await expect(submitPrint(ctx, { client: "Awa" }, new File([new Uint8Array([1, 2, 3])], "run.exe"))).rejects.toThrow(/Format/);
    await expect(submitPrint(ctx, { client: "" }, pdf())).rejects.toThrow(/nom/);
    expect(stored.size).toBe(0);
    expect(rows.length).toBe(0);
  });
  it("retire le fichier si l'enregistrement du travail échoue", async () => {
    failInsert = true;
    await expect(submitPrint(ctx, { client: "Awa" }, pdf())).rejects.toThrow(/Enregistrement/);
    expect(stored.size).toBe(0);
  });
});

describe("Imprimerie : le client est enregistré à chaque commande", () => {
  it("crée la fiche client à la première commande, sans doublon à la suivante (même téléphone)", async () => {
    await submitPrint(ctx, { client: "Awa Koné", telephone: "+236 70 12 34 56" }, pdf());
    await submitPrint(ctx, { client: "Awa K.", telephone: "70123456" }, pdf());
    const clients = rows.filter((r) => r.entity === "clients");
    expect(clients).toHaveLength(1);
    expect(clients[0]!.data).toMatchObject({ nom: "Awa Koné", telephone: "+236 70 12 34 56", statut: "Actif" });
    expect(clients[0]!.is_demo).toBe(false);
    expect(rows.filter((r) => r.entity === "impressions")).toHaveLength(2);
  });
  it("reconnaît un client sans téléphone par son nom", async () => {
    await submitPrint(ctx, { client: "Paul" }, pdf());
    await submitPrint(ctx, { client: "paul" }, pdf());
    expect(rows.filter((r) => r.entity === "clients")).toHaveLength(1);
  });
});

describe("Imprimerie : suivi par jeton", () => {
  it("renvoie l'état du travail sans chemin de fichier, et refuse un jeton inconnu ou mal formé", async () => {
    const { token } = await submitPrint(ctx, { client: "Awa" }, pdf());
    const s = await trackPrint(ctx, token);
    expect(s).toMatchObject({ statut: "Reçu", client: "Awa", copies: 1 });
    expect(JSON.stringify(s)).not.toContain("p1/");
    expect(await trackPrint(ctx, "x".repeat(24))).toBeNull();
    expect(await trackPrint(ctx, "court")).toBeNull();
  });
});
