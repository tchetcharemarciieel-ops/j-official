"use client";

import { Activity as ActivityIcon, Building2, CalendarDays, ArrowDownRight, ArrowUpRight, Plus, TrendingUp, Wallet } from "lucide-react";
import { useMemo } from "react";
import { ago, monthTrend, recentActivity } from "@/lib/dashboard-stats";
import { dashboardFor, sortWidgets } from "@/lib/auto-dashboard";
import { orderEntities, profileFor } from "@/lib/ui-profile";
import { computeWidget, type Row } from "@/lib/stats";
import type { LiveDash } from "@/lib/live-dashboard";
import type { ChartEvent, ChartOpen } from "@/lib/chart-data";
import { InteractiveChart } from "./charts/InteractiveChart";
import { BreakdownChart } from "./charts/BreakdownChart";
import type { AppSpec, Widget } from "@/lib/spec";

const PALETTE = ["#2563eb", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4"];
const fmt = (n: number, unit?: string) => `${n.toLocaleString("fr-FR")}${unit ? ` ${unit}` : ""}`;
const compact = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M` : n >= 10_000 ? `${Math.round(n / 1000).toLocaleString("fr-FR")} k` : n.toLocaleString("fr-FR"));
function monthLabel(k: string) {
  const [y, m] = k.split("-");
  return y && m ? new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("fr-FR", { month: "short" }) : k;
}

/** Tableau de bord 2D : cartes de chiffres avec évolution réelle, courbe mensuelle, répartition, activité récente et actions rapides. */
function ClassicBoard({ spec, readable, records, loading, onOpen, onNew, canCreate, embedded = false, demo = false }: { spec: AppSpec; readable: string[]; records: Record<string, Row[]>; loading: boolean; onOpen: (entity: string, id?: string) => void; onNew: (entity: string) => void; canCreate: (entity: string) => boolean; embedded?: boolean; demo?: boolean }) {
  const openChart = (o: ChartOpen) => { if (o.entity) onOpen(o.entity, o.id); };
  const ordered = useMemo(() => orderEntities(spec), [spec]);
  // Les modules les plus importants pour le métier passent en premier (cartes, graphiques, actions rapides).
  const widgets = useMemo(() => { const rank = (k: string) => ordered.findIndex((e) => e.key === k); const base = sortWidgets(dashboardFor(spec)).filter((w) => readable.includes(w.entity)); const kind = (t: string) => (t === "count" || t === "sum" ? 0 : t === "monthly" || t === "breakdown" ? 1 : 2); return [...base].sort((a, b) => kind(a.type) - kind(b.type) || rank(a.entity) - rank(b.entity)); }, [spec, readable, ordered]);
  const allNums = widgets.filter((w) => w.type === "count" || w.type === "sum");
  // Grille sans trou : 8, 4 ou 2 cartes (les autres chiffres restent dans les pages et les listes).
  const nums = allNums.slice(0, allNums.length >= 8 ? 8 : allNums.length >= 4 ? 4 : allNums.length >= 2 ? 2 : allNums.length);
  const monthly = widgets.filter((w) => w.type === "monthly");
  const breaks = widgets.filter((w) => w.type === "breakdown");
  const lists = widgets.filter((w) => w.type === "recent" || w.type === "low_stock");
  const activity = useMemo(() => recentActivity(spec, records, 8).filter((a) => readable.includes(a.entity)), [spec, records, readable]);
  const quick = ordered.filter((e) => readable.includes(e.key) && canCreate(e.key)).slice(0, 4);
  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  if (loading) return <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />)}</div>;
  const rows = (w: Widget) => records[w.entity] ?? [];
  return (
    <div className="space-y-5">
      {embedded && <div><h3 className="text-base font-semibold text-slate-900">Fiches des tableaux classiques</h3><p className="text-xs text-slate-500">Fiches libres saisies depuis le menu. Elles sont séparées des opérations des zones du plan (commandes, séjours, paiements), calculées plus haut.</p></div>}
      <div className={`flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between ${embedded ? "hidden" : ""}`}>
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold text-slate-900 sm:text-2xl">Bonjour 👋 {spec.name}</h2>
          <p className="mt-0.5 text-sm text-slate-500"><span className="capitalize">{today}</span> · {profileFor(spec).tagline}</p>
        </div>
        {quick.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {quick.map((e) => (
              <button key={e.key} onClick={() => onNew(e.key)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm hover:border-slate-300">
                <Plus className="h-4 w-4" style={{ color: "var(--app-primary)" }} aria-hidden />{e.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {nums.map((w, i) => {
          const r = computeWidget(spec, w, rows(w));
          if (r.kind !== "number") return null;
          const e = spec.entities.find((x) => x.key === w.entity)!;
          const t = monthTrend(rows(w), { field: w.type === "sum" ? w.field : undefined });
          const color = PALETTE[i % PALETTE.length]!;
          const hot = i === 2 || (nums.length < 3 && i === nums.length - 1);
          return (
            <button key={`${w.label}-${i}`} onClick={() => onOpen(w.entity)} className={`rounded-2xl border p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${hot ? "border-transparent text-white" : "border-slate-200 bg-white hover:border-slate-300"}`} style={hot ? { background: "var(--app-primary)" } : undefined} aria-label={w.label}>
              <div className="flex items-start justify-between gap-2">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg" style={hot ? { background: "rgba(255,255,255,0.2)", color: "#fff" } : { background: `${color}1a`, color }}>{w.type === "sum" ? <Wallet className="h-5 w-5" aria-hidden /> : <span aria-hidden>{e.icon}</span>}</span>
                {t.pct !== null && <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${hot ? "bg-white/20 text-white" : t.pct >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{t.pct >= 0 ? <ArrowUpRight className="h-3 w-3" aria-hidden /> : <ArrowDownRight className="h-3 w-3" aria-hidden />}{Math.abs(t.pct)}%</span>}
              </div>
              <p className={`mt-3 truncate text-xl font-bold sm:text-2xl ${hot ? "text-white" : "text-slate-900"}`}>{r.unit ? compact(r.value) : fmt(r.value)}{r.unit && <span className={`ml-1 text-xs font-medium ${hot ? "text-white/80" : "text-slate-500"}`}>{r.unit}</span>}</p>
              <p className={`mt-0.5 line-clamp-2 text-xs sm:text-sm ${hot ? "text-white/85" : "text-slate-500"}`}>{w.label}</p>
              {t.current > 0 && <p className={`mt-1 text-[11px] ${hot ? "text-white/70" : "text-slate-400"}`}>{w.type === "sum" ? `${fmt(t.current, r.unit)} ce mois-ci` : `+${t.current} ce mois-ci`}</p>}
            </button>
          );
        })}
      </div>

      {(monthly.length > 0 || breaks.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-3">
          {monthly[0] && <div className="lg:col-span-2"><AreaChart spec={spec} w={monthly[0]} rows={rows(monthly[0])} color={PALETTE[0]!} onOpen={openChart} demo={demo} /></div>}
          {breaks[0] && <ChartCard title={breaks[0].label}><Donut spec={spec} w={breaks[0]} rows={rows(breaks[0])} onOpen={openChart} /></ChartCard>}
          {monthly[1] && <div className="lg:col-span-2"><AreaChart spec={spec} w={monthly[1]} rows={rows(monthly[1])} color={PALETTE[1]!} onOpen={openChart} demo={demo} /></div>}
          {breaks[1] && <ChartCard title={breaks[1].label}><Donut shape="bars" spec={spec} w={breaks[1]} rows={rows(breaks[1])} onOpen={openChart} /></ChartCard>}
          {monthly.slice(2).map((w, i) => <div key={w.label} className="lg:col-span-2"><AreaChart spec={spec} w={w} rows={rows(w)} color={PALETTE[(i + 2) % PALETTE.length]!} onOpen={openChart} demo={demo} /></div>)}
          {breaks.slice(2).map((w, i) => <ChartCard key={w.label} title={w.label}><Donut shape={i % 2 ? "bars" : "donut"} spec={spec} w={w} rows={rows(w)} onOpen={openChart} /></ChartCard>)}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Activité récente" icon={<ActivityIcon className="h-4 w-4" aria-hidden />}>
          {activity.length === 0 ? <p className="text-sm text-slate-600">Rien pour l&apos;instant : les nouvelles fiches apparaîtront ici.</p> : (
            <ul className="divide-y divide-slate-100">
              {activity.map((a) => (
                <li key={`${a.entity}-${a.id}`}>
                  <button onClick={() => onOpen(a.entity, a.id)} className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-slate-50">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-base" aria-hidden>{a.icon}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-900">{a.title}</span><span className="block truncate text-xs text-slate-500">{a.entityLabel}</span></span>
                    <span className="shrink-0 text-xs text-slate-400">{ago(a.at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>
        <div className="space-y-4">
          <WeekCard dates={readable.flatMap((e) => (records[e] ?? []).map((r) => r.created_at))} />
          {lists.slice(0, 2).map((w) => {
            const r = computeWidget(spec, w, rows(w));
            if (r.kind !== "list") return null;
            return (
              <ChartCard key={w.label} title={w.label} icon={<TrendingUp className="h-4 w-4" aria-hidden />}>
                {r.items.length === 0 ? <p className="text-sm text-slate-600">{w.type === "low_stock" ? "Aucun élément sous le seuil." : "Aucune fiche pour l'instant."}</p> : (
                  <ul className="divide-y divide-slate-100">{r.items.map((it) => <li key={it.id} className="flex justify-between gap-2 py-2 text-sm"><button className="truncate text-left text-slate-800 hover:underline" onClick={() => onOpen(w.entity, it.id)}>{it.label}</button><span className={w.type === "low_stock" ? "shrink-0 font-medium text-red-600" : "shrink-0 text-slate-500"}>{it.detail}</span></li>)}</ul>
                )}
              </ChartCard>
            );
          })}
        </div>
      </div>
      <p className="text-xs text-slate-400">Tous les chiffres sont calculés sur vos fiches enregistrées.</p>
    </div>
  );
}

function ChartCard({ title, icon, className = "", children }: { title: string; icon?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900"><span className="text-slate-400">{icon}</span>{title}</h3>
      {children}
    </section>
  );
}

/** Opérations réelles d'un module (date, montant ou 1, titre de la fiche) : base des graphiques interactifs. */
function widgetEvents(spec: AppSpec, w: Widget, rows: Row[]): ChartEvent[] {
  const entity = spec.entities.find((e) => e.key === w.entity);
  const field = entity?.fields.find((f) => f.key === w.field);
  const titleField = entity?.fields.find((f) => f.type === "text") ?? entity?.fields[0];
  const unit = field?.type === "money" ? "FCFA" : undefined;
  return rows.map((r) => {
    const raw = w.dateField ? r.data[w.dateField] : r.created_at;
    const at = typeof raw === "string" && raw ? raw : r.created_at;
    const v = w.field ? Number(r.data[w.field]) : 1;
    const value = Number.isFinite(v) ? v : 0;
    return { id: r.id, at, value, label: String(r.data[titleField?.key ?? ""] ?? entity?.label ?? "Fiche"), detail: entity?.label, open: { entity: w.entity, id: r.id } };
  });
}

function AreaChart({ spec, w, rows, color, onOpen, demo }: { spec: AppSpec; w: Widget; rows: Row[]; color: string; onOpen: (o: ChartOpen) => void; demo?: boolean }) {
  const field = spec.entities.find((e) => e.key === w.entity)?.fields.find((f) => f.key === w.field);
  return <InteractiveChart title={w.label} unit={field?.type === "money" ? "FCFA" : undefined} events={widgetEvents(spec, w, rows)} color={color} onOpen={onOpen} demo={demo} />;
}

function Donut({ spec, w, rows, onOpen, shape = "donut" }: { spec: AppSpec; w: Widget; rows: Row[]; onOpen: (o: ChartOpen) => void; shape?: "donut" | "bars" }) {
  const entity = spec.entities.find((e) => e.key === w.entity);
  const titleField = entity?.fields.find((f) => f.type === "text") ?? entity?.fields[0];
  const items: Record<string, ChartEvent[]> = {};
  for (const r of rows) {
    const v = r.data[w.field ?? ""];
    const label = v === null || v === undefined || v === "" ? "Non renseigné" : typeof v === "boolean" ? (v ? "Oui" : "Non") : String(v);
    (items[label] ??= []).push({ id: r.id, at: r.created_at, value: 1, label: String(r.data[titleField?.key ?? ""] ?? entity?.label ?? "Fiche"), detail: entity?.label, open: { entity: w.entity, id: r.id } });
  }
  const points = Object.entries(items).map(([label, list]) => ({ label, value: list.length })).sort((a, b) => b.value - a.value);
  return <BreakdownChart title={w.label} shape={shape} points={points} items={items} onOpen={onOpen} />;
}

/** Semaine en cours : nombre de fiches créées chaque jour (données réelles), aujourd'hui en couleur. */
function WeekCard({ dates }: { dates: string[] }) {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const counts = new Map<string, number>();
  for (const at of dates) { const d = new Date(at); if (!Number.isNaN(d.getTime())) counts.set(key(d), (counts.get(key(d)) ?? 0) + 1); }
  const month = now.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  return (
    <ChartCard title={month.charAt(0).toUpperCase() + month.slice(1)} icon={<CalendarDays className="h-4 w-4" aria-hidden />}>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {days.map((d) => { const n = counts.get(key(d)) ?? 0; const today = key(d) === key(now); return (
          <div key={key(d)} className="flex flex-col items-center gap-1" title={`${n} fiche${n > 1 ? "s" : ""} créée${n > 1 ? "s" : ""}`}>
            <span className="text-[10px] font-medium uppercase text-slate-500" aria-label={d.toLocaleDateString("fr-FR", { weekday: "long" })}>{d.toLocaleDateString("fr-FR", { weekday: "narrow" })}</span>
            <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-semibold ${today ? "text-white" : "text-slate-800"}`} style={today ? { background: "var(--app-primary)" } : undefined}>{d.getDate()}</span>
            <span className={`text-[10px] ${n ? "font-semibold text-slate-700" : "text-slate-300"}`}>{n || "·"}</span>
          </div>
        ); })}
      </div>
      <p className="mt-2 text-[11px] text-slate-400">Fiches créées par jour</p>
    </ChartCard>
  );
}

// ---------- Tableau de bord « en direct » : mêmes données que les zones du plan ----------

const SHORTCUTS: Record<LiveDash["kind"], [string, string][]> = {
  restaurant: [["Caisse", "caisse"], ["Cuisine", "cuisine"], ["Salle", "salle"], ["Stock", "stock"]],
  hotel: [["Réception", "reception"], ["Chambres", "chambres"], ["Restaurant", "restaurant"], ["Bureau", "bureau"]],
  garage: [["Atelier", "atelier"], ["Accueil", "accueil"], ["Stock", "stock"], ["Bureau", "bureau"]],
};

type BoardProps = { spec: AppSpec; readable: string[]; records: Record<string, Row[]>; loading: boolean; onOpen: (entity: string, id?: string) => void; onNew: (entity: string) => void; canCreate: (entity: string) => boolean };

/**
 * Restaurant, hôtel, garage : le tableau de bord lit les données des zones du plan (commandes, séjours, paiements,
 * stock, interventions). Il se met à jour dès qu'une action est faite dans une zone ; un clic ouvre la zone concernée.
 */
export function Dashboard2D(props: BoardProps & { live?: LiveDash | null; onZone?: (zone: string) => void; demo?: boolean }) {
  const { live, onZone, demo, ...rest } = props;
  if (!live || !onZone) return <ClassicBoard {...rest} demo={demo} />;
  const hasClassic = rest.readable.some((k) => (rest.records[k] ?? []).length > 0);
  return (
    <div className="space-y-8">
      <LiveBoard spec={rest.spec} live={live} loading={rest.loading} onZone={onZone} demo={demo} />
      {hasClassic && <ClassicBoard {...rest} embedded demo={demo} />}
    </div>
  );
}

function LiveBoard({ spec, live, loading, onZone, demo }: { spec: AppSpec; live: LiveDash; loading: boolean; onZone: (zone: string) => void; demo?: boolean }) {
  const openChart = (o: ChartOpen) => { if (o.zone) onZone(o.zone); };
  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  if (loading) return <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />)}</div>;
  const nums = live.kpis.slice(0, live.kpis.length >= 8 ? 8 : live.kpis.length >= 4 ? 4 : live.kpis.length);
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold text-slate-900 sm:text-2xl">Bonjour 👋 {spec.name}</h2>
          <p className="mt-0.5 text-sm text-slate-500"><span className="capitalize">{today}</span> · {profileFor(spec).tagline}</p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-slate-500"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" /></span>Mis à jour automatiquement avec les zones du plan</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {SHORTCUTS[live.kind].map(([label, zone]) => (
            <button key={zone} onClick={() => onZone(zone)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm hover:border-slate-300">
              <Building2 className="h-4 w-4" style={{ color: "var(--app-primary)" }} aria-hidden />{label}
            </button>
          ))}
        </div>
      </div>

      {live.empty && <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">Aucune opération n&apos;est encore enregistrée : les indicateurs valent 0 (ce sont les vraies valeurs) et se mettront à jour dès la première commande, réservation ou intervention saisie dans une zone du plan.</p>}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {nums.map((k, i) => {
          const hot = i === 0;
          return (
            <button key={k.label} onClick={() => onZone(k.zone)} className={`rounded-2xl border p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${hot ? "border-transparent text-white" : "border-slate-200 bg-white hover:border-slate-300"}`} style={hot ? { background: "var(--app-primary)" } : undefined} aria-label={`${k.label} : ${k.value} ${k.unit ?? ""}. Ouvrir la zone`}>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg ${hot ? "bg-white/20" : "bg-slate-100"}`} aria-hidden>{k.icon ?? "📊"}</span>
              <p className={`mt-3 truncate text-xl font-bold sm:text-2xl ${hot ? "text-white" : "text-slate-900"}`}>{k.value}{k.unit && <span className={`ml-1 text-xs font-medium ${hot ? "text-white/80" : "text-slate-500"}`}>{k.unit}</span>}</p>
              <p className={`mt-0.5 line-clamp-2 text-xs sm:text-sm ${hot ? "text-white/85" : "text-slate-500"}`}>{k.label}</p>
              {k.hint && <p className={`mt-1 line-clamp-2 text-[11px] ${hot ? "text-white/70" : "text-slate-400"}`}>{k.hint}</p>}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {live.series[0] && <div className="lg:col-span-2"><InteractiveChart title={live.series[0].title} unit={live.series[0].unit} events={live.series[0].events} color={PALETTE[0]!} onOpen={openChart} demo={demo} /></div>}
        {live.breakdowns[0] && <ChartCard title={live.breakdowns[0].title}><BreakdownChart title={live.breakdowns[0].title} shape={live.breakdowns[0].shape} points={live.breakdowns[0].points} items={live.breakdowns[0].items} onOpen={openChart} showValue={live.breakdowns[0].title.startsWith("Dépenses") || live.breakdowns[0].title.startsWith("Commandes")} unit="FCFA" /></ChartCard>}
        {live.series[1] && <div className="lg:col-span-2"><InteractiveChart title={live.series[1].title} unit={live.series[1].unit} events={live.series[1].events} color={PALETTE[4]!} onOpen={openChart} demo={demo} goodIsDown={live.series[1].goodIsDown} /></div>}
        {live.breakdowns[1] && <ChartCard title={live.breakdowns[1].title}><BreakdownChart title={live.breakdowns[1].title} shape={live.breakdowns[1].shape} points={live.breakdowns[1].points} items={live.breakdowns[1].items} onOpen={openChart} showValue unit="FCFA" /></ChartCard>}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Activité récente" icon={<ActivityIcon className="h-4 w-4" aria-hidden />}>
          {live.activity.length === 0 ? <p className="text-sm text-slate-600">Rien pour l&apos;instant : les nouvelles opérations des zones apparaîtront ici.</p> : (
            <ul className="divide-y divide-slate-100">
              {live.activity.map((a) => (
                <li key={`${a.id}-${a.title}`}>
                  <button onClick={() => onZone(a.zone)} className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-slate-50">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-base" aria-hidden>{a.icon}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-900">{a.title}</span><span className="block truncate text-xs text-slate-500">{a.sub}</span></span>
                    <span className="shrink-0 text-xs text-slate-400">{ago(a.at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>
        <div className="space-y-4">
          <WeekCard dates={live.created} />
          {live.lists.map((l) => (
            <ChartCard key={l.title} title={l.title} icon={<TrendingUp className="h-4 w-4" aria-hidden />}>
              {l.items.length === 0 ? <p className="text-sm text-slate-600">{l.empty}</p> : (
                <ul className="divide-y divide-slate-100">{l.items.map((it, i) => <li key={`${it.label}-${i}`} className="flex justify-between gap-2 py-2 text-sm"><button className="truncate text-left text-slate-800 hover:underline" onClick={() => onZone(it.zone)}>{it.label}</button><span className={it.tone === "red" ? "shrink-0 font-medium text-red-600" : it.tone === "amber" ? "shrink-0 font-medium text-amber-600" : "shrink-0 text-slate-500"}>{it.detail}</span></li>)}</ul>
              )}
            </ChartCard>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-400">Tous les chiffres sont calculés sur les fiches enregistrées dans les zones du plan (commandes, séjours, paiements, dépenses, stock).</p>
    </div>
  );
}
