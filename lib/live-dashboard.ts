/**
 * Tableau de bord « en direct » du restaurant, de l'hôtel et du garage.
 *
 * Le plan 3D/2D et ce tableau de bord lisent les MÊMES données (celles des zones : commandes, séjours,
 * paiements, dépenses, stock, interventions). Aucune donnée n'est copiée ni dupliquée : chaque indicateur
 * est recalculé à partir des fiches enregistrées, donc toute action dans une zone met le tableau de bord
 * à jour (et inversement, un clic sur un indicateur ouvre la zone concernée).
 */
import * as V from "./venue/model";
import * as G from "./garage/model";
import type { ChartEvent } from "./chart-data";

export type LiveKpi = { label: string; value: string; unit?: string; hint?: string; zone: string; icon?: string; hot?: boolean };
export type LivePoint = { label: string; value: number };
export type LiveItem = { label: string; detail: string; zone: string; tone?: "red" | "amber" | "slate" };
export type LiveDash = {
  kind: "restaurant" | "hotel" | "garage";
  kpis: LiveKpi[];
  /** Courbes : liste réelle des opérations (paiements, dépenses) ; regroupées par jour/semaine/mois/année par le graphique. */
  series: { title: string; unit: string; goodIsDown?: boolean; events: ChartEvent[] }[];
  /** Répartitions : chaque part garde les opérations qui la composent. */
  breakdowns: { title: string; shape: "donut" | "bars"; points: LivePoint[]; items: Record<string, ChartEvent[]> }[];
  lists: { title: string; empty: string; items: LiveItem[] }[];
  activity: { id: string; icon: string; title: string; sub: string; at: string; zone: string }[];
  /** Dates (ISO) des fiches créées : alimente la carte « semaine en cours ». */
  created: string[];
  /** Vrai tant qu'aucune opération n'est enregistrée (les indicateurs valent 0, ce sont de vraies valeurs). */
  empty: boolean;
};

const money = (n: number) => Math.round(n).toLocaleString("fr-FR");
const top = (m: Map<string, number> | [string, number][], n = 6): LivePoint[] => [...(m instanceof Map ? m.entries() : m)].sort((a, b) => b[1] - a[1]).slice(0, n).map(([label, value]) => ({ label, value }));

type VDoc<T> = V.Doc<T>;

export function venueLive(kind: "restaurant" | "hotel", d: V.VenueData, now = new Date()): LiveDash {
  const month = V.periodPreset("month", now);
  const t = V.today(now);
  const fin = V.finances(d, month);
  const orders = d.order as VDoc<V.Order>[];
  const stays = d.stay as VDoc<V.Stay>[];
  const rooms = d.room as VDoc<V.Room>[];
  const guests = d.guest as VDoc<V.Guest>[];
  const bookings = d.booking as VDoc<V.Booking>[];
  const items = d.item as VDoc<V.Item>[];
  const payments = d.payment as VDoc<V.Payment>[];
  const alerts = V.stockAlerts(items);
  const open = orders.filter((o) => ["en_attente", "en_preparation", "prete"].includes(o.data.status));
  const guestName = (id: string) => guests.find((g) => g.id === id)?.data.name ?? "Client";
  const roomNo = (id: string) => rooms.find((r) => r.id === id)?.data.number ?? "?";

  const kpis: LiveKpi[] = [];
  const lists: LiveDash["lists"] = [];
  const breakdowns: LiveDash["breakdowns"] = [];

  if (kind === "hotel") {
    const states = rooms.map((r) => V.roomState(r, stays, now));
    const occupied = states.filter((s) => s === "occupee").length;
    const arrivals = stays.filter((s) => s.data.status === "reservee" && s.data.arrival === t);
    const departures = stays.filter((s) => s.data.status === "arrivee" && s.data.departure === t);
    const toClean = states.filter((s) => s === "a_nettoyer").length;
    kpis.push(
      { label: "Taux d'occupation", value: rooms.length ? `${Math.round((occupied / rooms.length) * 100)}` : "0", unit: "%", hint: `${occupied} chambre${occupied > 1 ? "s" : ""} occupée${occupied > 1 ? "s" : ""} sur ${rooms.length}`, zone: "chambres", icon: "🛏️" },
      { label: "Arrivées aujourd'hui", value: String(arrivals.length), hint: "Séjours réservés", zone: "reception", icon: "🛎️" },
      { label: "Départs aujourd'hui", value: String(departures.length), hint: "Clients en séjour", zone: "reception", icon: "🧳" },
      { label: "Chambres à nettoyer", value: String(toClean), zone: "chambres", icon: "🧹" },
      { label: "Recettes du mois", value: money(fin.receipts), unit: "FCFA", hint: `Hébergement ${money(fin.lodging)} · restaurant ${money(fin.restaurant)}`, zone: "bureau", icon: "💰" },
      { label: "Dépenses du mois", value: money(fin.spent), unit: "FCFA", zone: "bureau", icon: "💸" },
      { label: "Commandes restaurant en cours", value: String(open.length), zone: "restaurant", icon: "🍽️" },
      { label: "Stock sous le seuil", value: String(alerts.low.length + alerts.out.length), zone: "cuisine", icon: "📦" },
    );
    const stateCount = new Map<string, number>();
    for (const s of states) stateCount.set(V.ROOM_STATE_LABELS[s], (stateCount.get(V.ROOM_STATE_LABELS[s]) ?? 0) + 1);
    const roomItems: Record<string, ChartEvent[]> = {};
    rooms.forEach((r, i) => { const lab = V.ROOM_STATE_LABELS[states[i]!]; (roomItems[lab] ??= []).push({ id: r.id, at: now.toISOString(), value: 0, label: `Chambre ${r.data.number}`, detail: [r.data.type, r.data.floor && `étage ${r.data.floor}`].filter(Boolean).join(" · "), open: { zone: "chambres" } }); });
    breakdowns.push({ title: "Chambres par état", shape: "donut", points: top(stateCount), items: roomItems });
    lists.push({
      title: "Arrivées et départs du jour",
      empty: "Aucune arrivée ni départ prévu aujourd'hui.",
      items: [
        ...arrivals.map((s) => ({ label: guestName(s.data.guest_id), detail: `Arrive · chambre ${roomNo(s.data.room_id)}`, zone: "reception", tone: "slate" as const })),
        ...departures.map((s) => ({ label: guestName(s.data.guest_id), detail: `Part · chambre ${roomNo(s.data.room_id)}`, zone: "reception", tone: "amber" as const })),
      ].slice(0, 6),
    });
  } else {
    const todayBookings = bookings.filter((b) => b.data.date === t && V.BOOKING_ACTIVE.includes(b.data.status));
    kpis.push(
      { label: "Recettes du mois", value: money(fin.receipts), unit: "FCFA", hint: `${fin.payments.length} paiement${fin.payments.length > 1 ? "s" : ""} confirmé${fin.payments.length > 1 ? "s" : ""}`, zone: "caisse", icon: "💰" },
      { label: "Commandes en cours", value: String(open.length), hint: "En attente, en préparation ou prêtes", zone: "cuisine", icon: "🍳" },
      { label: "Réservations aujourd'hui", value: String(todayBookings.length), hint: `${todayBookings.reduce((a, b) => a + b.data.guests, 0)} couverts`, zone: "salle", icon: "📅" },
      { label: "Stock sous le seuil", value: String(alerts.low.length + alerts.out.length), hint: alerts.out.length ? `${alerts.out.length} en rupture` : undefined, zone: "stock", icon: "📦" },
      { label: "Dépenses du mois", value: money(fin.spent), unit: "FCFA", zone: "bureau", icon: "💸" },
      { label: "Résultat du mois", value: money(fin.profit), unit: "FCFA", hint: "Recettes − dépenses", zone: "bureau", icon: "📈" },
    );
    const status = new Map<string, number>();
    for (const o of fin.orders) status.set(V.ORDER_STATUS_LABELS[o.data.status], (status.get(V.ORDER_STATUS_LABELS[o.data.status]) ?? 0) + 1);
    const orderItems: Record<string, ChartEvent[]> = {};
    for (const o of fin.orders) (orderItems[V.ORDER_STATUS_LABELS[o.data.status]] ??= []).push({ id: o.id, at: o.created_at, value: o.data.total, label: `Commande ${o.data.number}`, detail: `${o.data.customer || V.PAY_STATUS_LABELS[o.data.pay_status]}`, open: { zone: "cuisine" } });
    breakdowns.push({ title: "Commandes du mois par statut", shape: "bars", points: top(status), items: orderItems });
    lists.push({
      title: "Stock à réapprovisionner",
      empty: "Aucun produit sous le seuil.",
      items: [...alerts.out, ...alerts.low].slice(0, 6).map((i) => ({ label: i.data.name, detail: i.data.qty <= 0 ? "Rupture" : `Reste ${V.fmtQty(i.data.qty)} ${i.data.unit}`, zone: "stock", tone: i.data.qty <= 0 ? ("red" as const) : ("amber" as const) })),
    });
  }
  const expItems: Record<string, ChartEvent[]> = {};
  for (const e of fin.expenses) (expItems[e.data.category] ??= []).push({ id: e.id, at: e.data.date, value: e.data.amount, label: e.data.description || e.data.category, detail: e.data.reference || undefined, open: { zone: "bureau" } });
  breakdowns.push({ title: "Dépenses du mois par catégorie", shape: kind === "hotel" ? "bars" : "donut", points: top(fin.byCategory), items: expItems });

  const orderNo = (id: string) => orders.find((o) => o.id === id)?.data.number ?? "";
  const stayRef = (id: string) => stays.find((x) => x.id === id)?.data.ref ?? "";
  const payEvents: ChartEvent[] = payments
    .filter((p) => p.data.status === "confirme")
    .map((p) => ({ id: p.id, at: p.data.confirmed_at ?? p.data.at, value: p.data.amount, label: `Paiement ${V.PAYMENT_METHOD_LABELS[p.data.method]}`, detail: p.data.target === "stay" ? `Séjour ${stayRef(p.data.target_id)}` : `Commande ${orderNo(p.data.target_id)}`, open: { zone: kind === "hotel" ? "bureau" : "caisse" } }));
  const expEvents: ChartEvent[] = (d.expense as VDoc<V.Expense>[]).filter((e) => !e.data.deleted).map((e) => ({ id: e.id, at: e.data.date, value: e.data.amount, label: e.data.description || e.data.category, detail: e.data.category, open: { zone: "bureau" } }));
  const series: LiveDash["series"] = [
    { title: "Recettes (FCFA)", unit: "FCFA", events: payEvents },
    { title: "Dépenses (FCFA)", unit: "FCFA", goodIsDown: true, events: expEvents },
  ];

  const activity: LiveDash["activity"] = [
    ...orders.map((o) => ({ id: o.id, icon: "🍽️", title: `Commande ${o.data.number}`, sub: `${V.ORDER_STATUS_LABELS[o.data.status]} · ${money(o.data.total)} FCFA`, at: o.created_at, zone: kind === "hotel" ? "restaurant" : "cuisine" })),
    ...stays.map((s) => ({ id: s.id, icon: "🛏️", title: `Séjour ${s.data.ref}`, sub: `${guestName(s.data.guest_id)} · chambre ${roomNo(s.data.room_id)} · ${V.STAY_STATUS_LABELS[s.data.status]}`, at: s.created_at, zone: "reception" })),
    ...bookings.map((b) => ({ id: b.id, icon: "📅", title: `Réservation ${b.data.name}`, sub: `${b.data.guests} pers. · ${V.fmtDate(b.data.date)} ${b.data.start}`, at: b.created_at, zone: "salle" })),
    ...payments.filter((p) => p.data.status === "confirme").map((p) => ({ id: p.id, icon: "💰", title: `Paiement ${money(p.data.amount)} FCFA`, sub: V.PAYMENT_METHOD_LABELS[p.data.method], at: p.data.confirmed_at ?? p.data.at, zone: kind === "hotel" ? "bureau" : "caisse" })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);
  const created = [...orders, ...stays, ...bookings, ...payments].map((x) => x.created_at);
  return { kind, kpis: kpis.slice(0, 8), series, breakdowns, lists, activity, created, empty: orders.length + stays.length + bookings.length + payments.length + (d.expense as unknown[]).length === 0 };
}

export function garageLive(d: G.GarageData, now = new Date()): LiveDash {
  const month = G.periodPreset("month", now);
  const fin = G.finances(d, month);
  const jobs = d.job as V.Doc<G.Job>[];
  const vehicles = d.vehicle as V.Doc<G.Vehicle>[];
  const clients = d.client as V.Doc<G.Client>[];
  const parts = d.part as V.Doc[];
  const alerts = G.stockAlerts(parts);
  const running = jobs.filter((j) => ["attente", "diagnostic", "reparation", "controle"].includes(j.data.status));
  const ready = jobs.filter((j) => j.data.status === "pret");
  const plate = (id: string) => vehicles.find((v) => v.id === id)?.data.plate ?? "";
  const kpis: LiveKpi[] = [
    { label: "Interventions en cours", value: String(running.length), hint: "Attente, diagnostic, réparation, contrôle", zone: "atelier", icon: "🔧" },
    { label: "Véhicules prêts à remettre", value: String(ready.length), zone: "atelier", icon: "🚗" },
    { label: "Recettes du mois", value: money(fin.receipts), unit: "FCFA", hint: `${fin.payments.length} paiement${fin.payments.length > 1 ? "s" : ""}`, zone: "bureau", icon: "💰" },
    { label: "Reste à encaisser", value: money(fin.outstanding), unit: "FCFA", hint: `${fin.openInvoices.length} facture${fin.openInvoices.length > 1 ? "s" : ""} ouverte${fin.openInvoices.length > 1 ? "s" : ""}`, zone: "bureau", icon: "🧾" },
    { label: "Dépenses du mois", value: money(fin.expenses), unit: "FCFA", zone: "bureau", icon: "💸" },
    { label: "Pièces sous le seuil", value: String(alerts.low.length + alerts.out.length), zone: "stock", icon: "📦" },
    { label: "Clients", value: String(clients.length), zone: "accueil", icon: "👥" },
    { label: "Véhicules enregistrés", value: String(vehicles.length), zone: "accueil", icon: "🚙" },
  ];
  const status = new Map<string, number>();
  for (const j of jobs) status.set(G.JOB_STATUS_LABELS[j.data.status], (status.get(G.JOB_STATUS_LABELS[j.data.status]) ?? 0) + 1);
  const invoices = d.invoice as V.Doc<G.Invoice>[];
  const invNo = (id: string) => invoices.find((i) => i.id === id)?.data.number ?? "";
  const payEvents: ChartEvent[] = (d.payment as V.Doc<G.Payment>[]).filter((p) => !p.data.cancelled).map((p) => ({ id: p.id, at: p.data.received_at, value: p.data.amount, label: `Paiement ${G.PAYMENT_METHOD_LABELS[p.data.method]}`, detail: `Facture ${invNo(p.data.invoice_id)} · reçu ${p.data.receipt_no}`, open: { zone: "bureau" } }));
  const expEvents: ChartEvent[] = (d.expense as V.Doc<G.Expense>[]).filter((e) => !e.data.deleted).map((e) => ({ id: e.id, at: e.data.date, value: e.data.amount, label: e.data.description || e.data.category, detail: e.data.category, open: { zone: "bureau" } }));
  const jobItems: Record<string, ChartEvent[]> = {};
  for (const j of jobs) (jobItems[G.JOB_STATUS_LABELS[j.data.status]] ??= []).push({ id: j.id, at: j.created_at, value: 0, label: `${j.data.ref} ${plate(j.data.vehicle_id)}`.trim(), detail: j.data.complaint.slice(0, 50), open: { zone: "atelier" } });
  const expItems: Record<string, ChartEvent[]> = {};
  for (const e of fin.expenseRows) (expItems[e.data.category] ??= []).push({ id: e.id, at: e.data.date, value: e.data.amount, label: e.data.description || e.data.category, open: { zone: "bureau" } });
  const part = (p: V.Doc) => p as V.Doc<G.Part>;
  return {
    kind: "garage",
    kpis,
    series: [
      { title: "Recettes (FCFA)", unit: "FCFA", events: payEvents },
      { title: "Dépenses (FCFA)", unit: "FCFA", goodIsDown: true, events: expEvents },
    ],
    breakdowns: [
      { title: "Interventions par statut", shape: "donut", points: top(status), items: jobItems },
      { title: "Dépenses du mois par catégorie", shape: "bars", points: top(fin.byCategory), items: expItems },
    ],
    lists: [
      { title: "Pièces à réapprovisionner", empty: "Aucune pièce sous le seuil.", items: [...alerts.out, ...alerts.low].slice(0, 6).map((p) => ({ label: part(p).data.name, detail: part(p).data.qty <= 0 ? "Rupture" : `Reste ${part(p).data.qty}`, zone: "stock", tone: part(p).data.qty <= 0 ? ("red" as const) : ("amber" as const) })) },
      { title: "Prêts à remettre", empty: "Aucun véhicule prêt pour le moment.", items: ready.slice(0, 6).map((j) => ({ label: `${j.data.ref} ${plate(j.data.vehicle_id)}`.trim(), detail: j.data.complaint.slice(0, 40), zone: "atelier", tone: "slate" as const })) },
    ],
    activity: jobs
      .map((j) => ({ id: j.id, icon: "🔧", title: `Intervention ${j.data.ref}`, sub: `${plate(j.data.vehicle_id)} · ${G.JOB_STATUS_LABELS[j.data.status]}`, at: j.updated_at || j.created_at, zone: "atelier" }))
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 8),
    created: [...jobs, ...(d.payment as V.Doc[]), ...(d.invoice as V.Doc[])].map((x) => x.created_at),
    empty: jobs.length + (d.payment as unknown[]).length + clients.length === 0,
  };
}

/** Nombre de fiches réelles derrière une entrée du menu (même source que le plan), ou null si non applicable. */
export function moduleCount(target: { zone: string; option?: string }, d: V.VenueData, memberCount: number): number | null {
  const key = `${target.zone}/${target.option ?? ""}`;
  const n = (x: unknown[]) => x.length;
  switch (key) {
    case "caisse/carte":
    case "restaurant/carte":
      return n((d.menu as VDoc<V.MenuItem>[]).filter((m) => m.data.active));
    case "stock/produits":
    case "cuisine/stock":
      return n((d.item as VDoc<V.Item>[]).filter((i) => i.data.active));
    case "caisse/commandes":
    case "restaurant/commandes":
      return n((d.order as VDoc<V.Order>[]).filter((o) => o.data.status !== "annulee"));
    case "caisse/factures":
      return n((d.order as VDoc<V.Order>[]).filter((o) => o.data.receipt_no));
    case "caisse/rapport":
    case "restaurant/caisse":
    case "reception/paiements":
      return n((d.payment as VDoc<V.Payment>[]).filter((p) => p.data.status === "confirme"));
    case "bureau/finances":
      return n((d.expense as VDoc<V.Expense>[]).filter((e) => !e.data.deleted));
    case "bureau/personnel":
      return memberCount;
    case "salle/reservations":
      return n((d.booking as VDoc<V.Booking>[]).filter((b) => V.BOOKING_ACTIVE.includes(b.data.status)));
    case "reception/reservations":
      return n((d.stay as VDoc<V.Stay>[]).filter((s) => V.STAY_ACTIVE.includes(s.data.status)));
    case "chambres/":
      return n(d.room);
    case "reception/clients":
      return n(d.guest);
    default:
      return null;
  }
}
