import { describe, expect, it } from "vitest";
import { runOp as venueOp, type OpContext } from "@/lib/venue/engine";
import { MemoryStore } from "@/lib/venue/memory-store";
import { runOp as garageOp } from "@/lib/garage/engine";
import { MemoryStore as GarageStore } from "@/lib/garage/memory-store";
import { garageLive, venueLive } from "@/lib/live-dashboard";

const OWNER = "00000000-0000-4000-8000-0000000000aa";
const NOW = new Date("2026-10-28T10:00:00Z");
const k = () => crypto.randomUUID();
const kpi = (d: ReturnType<typeof venueLive>, label: string) => d.kpis.find((x) => x.label === label)!;

function venue(kind: "restaurant" | "hotel") {
  const store = new MemoryStore();
  const ctx: OpContext = { store, actor: { id: OWNER, role: "owner" }, members: [OWNER], kind, now: () => NOW, uuid: () => crypto.randomUUID() };
  return { store, run: (op: string, input: unknown) => venueOp(ctx, op, input) };
}

describe("tableau de bord en direct : même source que les zones du plan", () => {
  it("hôtel : réservation, arrivée, paiement et dépense mettent les indicateurs à jour", async () => {
    const { store, run } = venue("hotel");
    await run("settings.save", { answered: true, has_restaurant: true });
    const room = await run("room.save", { number: "101", type: "Double", capacity: 2, price_night: 25000 });
    await run("room.save", { number: "102", type: "Simple", capacity: 1, price_night: 15000 });
    let d = venueLive("hotel", store.data, NOW);
    expect(d.empty).toBe(true);
    expect(kpi(d, "Taux d'occupation").value).toBe("0");

    const st = await run("stay.save", { room_id: room.id, guest: { name: "M. Doko" }, arrival: "2026-10-28", departure: "2026-10-30", adults: 1, rate: 25000, idem: k() });
    d = venueLive("hotel", store.data, NOW);
    expect(kpi(d, "Arrivées aujourd'hui").value).toBe("1");
    expect(d.lists[0]!.items[0]!.label).toBe("M. Doko");

    await run("stay.status", { id: st.id, to: "arrivee" });
    d = venueLive("hotel", store.data, NOW);
    expect(kpi(d, "Taux d'occupation").value).toBe("50");
    expect(kpi(d, "Départs aujourd'hui").value).toBe("0");

    await run("payment.add", { target: "stay", target_id: st.id, amount: 50000, method: "especes", idem: k() });
    await run("expense.save", { date: "2026-10-28", category: "Entretien et réparations", amount: 12000, description: "Plomberie", zone: "chambres", idem: k() });
    d = venueLive("hotel", store.data, NOW);
    expect(kpi(d, "Recettes du mois").value).toBe((50000).toLocaleString("fr-FR"));
    expect(kpi(d, "Dépenses du mois").value).toBe((12000).toLocaleString("fr-FR"));
    expect(d.series[0]!.points.at(-1)!.value).toBe(50000);
    expect(d.empty).toBe(false);

    await run("stay.status", { id: st.id, to: "partie" });
    d = venueLive("hotel", store.data, NOW);
    expect(kpi(d, "Chambres à nettoyer").value).toBe("1");
  });

  it("restaurant : commande et stock actualisent les ventes et les alertes", async () => {
    const { store, run } = venue("restaurant");
    const rice = await run("item.save", { zone: "stock", name: "Riz", category: "ingredient", unit: "kg", unit_price: 800, min_qty: 2, initial_qty: 3 });
    const dish = await run("menu.save", { name: "Riz sauce", category: "plat", price: 2500, portions: 1, recipe: [{ item_id: rice.id, qty: 0.5 }] });
    let d = venueLive("restaurant", store.data, NOW);
    expect(kpi(d, "Commandes en cours").value).toBe("0");
    const o = await run("order.create", { source: "caisse", lines: [{ menu_id: dish.id, qty: 2 }], idem: k() });
    d = venueLive("restaurant", store.data, NOW);
    expect(kpi(d, "Commandes en cours").value).toBe("1");
    expect(d.activity[0]!.title).toContain("Commande");
    await run("payment.add", { target: "order", target_id: o.id, amount: 5000, method: "especes", idem: k() });
    d = venueLive("restaurant", store.data, NOW);
    expect(kpi(d, "Recettes du mois").value).toBe((5000).toLocaleString("fr-FR"));
  });

  it("garage : intervention et paiement mettent le tableau de bord à jour", async () => {
    const store = new GarageStore();
    const ctx = { store, actor: { id: OWNER, role: "owner" as const }, members: [OWNER] };
    const client = await garageOp(ctx, "client.save", { name: "M. Awa", phone: "70000000" });
    const vehicle = await garageOp(ctx, "vehicle.save", { client_id: client.id, plate: "AB123CD", make: "Toyota", model: "Hilux" });
    let d = garageLive(store.data, NOW);
    expect(d.kpis.find((x) => x.label === "Interventions en cours")!.value).toBe("0");
    await garageOp(ctx, "job.create", { client_id: client.id, vehicle_id: vehicle.id, complaint: "Bruit au freinage", idem: k() });
    d = garageLive(store.data, NOW);
    expect(d.kpis.find((x) => x.label === "Interventions en cours")!.value).toBe("1");
    expect(d.kpis.find((x) => x.label === "Véhicules enregistrés")!.value).toBe("1");
    expect(d.breakdowns[0]!.points[0]!.value).toBe(1);
  });
});
