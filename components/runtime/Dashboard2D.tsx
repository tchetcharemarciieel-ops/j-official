"use client";

import { Activity as ActivityIcon, Building2, CalendarDays, ArrowDownRight, ArrowUpRight, Plus, TrendingUp, Wallet } from "lucide-react";
import { useMemo } from "react";
import { ago, monthTrend, recentActivity } from "@/lib/dashboard-stats";
import { dashboardFor, sortWidgets } from "@/lib/auto-dashboard";
import { orderEntities, profileFor } from "@/lib/ui-profile";
import { computeWidget, type Row } from "@/lib/stats";
import type { LiveDash } from "@/lib/live-dashboard";
import type { AppSpec, Widget } from "@/lib/spec";

const PALETTE = ["#2563eb", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4"];
const fmt = (n: number, unit?: string) => `${n.toLocaleString("fr-FR")}${unit ? ` ${unit}` : ""}`;
const compact = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M` : n >= 10_000 ? `${Math.round(n / 1000).toLocaleString("fr-FR")} k` : n.toLocaleString("fr-FR"));
function monthLabel(k: string) {
  const [y, m] = k.split("-");
  return y && m ? new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("fr-FR", { month: "short" }) : k;
}

/** Tableau de bord 2D : cartes de chiffres avec évolution réelle, courbe mensuelle, répartition, activité récente et actions rapides. */
function ClassicBoard({ spec, readable, records, loading, onOpen, onNew, canCreate, embedded = false }: { spec: AppSpec; readable: string[]; records: Record<string, Row[]>; loading: boolean; onOpen: (entity: string, id?: string) => void; onNew: (entity: string) => void; canCreate: (entity: string) => boolean; embedded?: boolean }) {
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
          {monthly[0] && <ChartCard className="lg:col-span-2" title={monthly[0].label}><AreaChart spec={spec} w={monthly[0]} rows={rows(monthly[0])} color={PALETTE[0]!} /></ChartCard>}
          {breaks[0] && <ChartCard title={breaks[0].label}><Donut spec={spec} w={breaks[0]} rows={rows(breaks[0])} /></ChartCard>}
          {monthly[1] && <ChartCard className="lg:col-span-2" title={monthly[1].label}><AreaChart spec={spec} w={monthly[1]} rows={rows(monthly[1])} color={PALETTE[1]!} /></ChartCard>}
          {breaks[1] && <ChartCard title={breaks[1].label}><Bars spec={spec} w={breaks[1]} rows={rows(breaks[1])} /></ChartCard>}
          {monthly.slice(2).map((w, i) => <ChartCard key={w.label} className="lg:col-span-2" title={w.label}><AreaChart spec={spec} w={w} rows={rows(w)} color={PALETTE[(i + 2) % PALETTE.length]!} /></ChartCard>)}
          {breaks.slice(2).map((w, i) => <ChartCard key={w.label} title={w.label}>{i % 2 ? <Bars spec={spec} w={w} rows={rows(w)} /> : <Donut spec={spec} w={w} rows={rows(w)} />}</ChartCard>)}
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

/** Courbe mensuelle en aire (SVG) : un point par mois ayant des fiches. */
function AreaChart({ spec, w, rows, color }: { spec: AppSpec; w: Widget; rows: Row[]; color: string }) {
  const r = computeWidget(spec, w, rows);
  if (r.kind !== "series" || r.points.length === 0) return <p className="py-6 text-sm text-slate-600">Pas encore de données.</p>;
  return <AreaChartPts title={w.label} unit={r.unit} points={r.points.map((p) => ({ label: monthLabel(p.label), value: p.value }))} color={color} />;
}

/** Courbe en aire à partir de points déjà calculés (libellés prêts à afficher). */
function AreaChartPts({ title, unit, points, color }: { title: string; unit?: string; points: { label: string; value: number }[]; color: string }) {
  const r = { unit };
  const w = { label: title };
  const pts = points;
  if (pts.length === 0 || pts.every((p) => p.value === 0)) return <p className="py-6 text-sm text-slate-600">Aucune donnée enregistrée sur cette période.</p>;
  const max = Math.max(...pts.map((p) => p.value), 1);
  const W = 340, H = 150, padL = 34, padR = 10, padT = 22, padB = 8;
  const x = (i: number) => (pts.length === 1 ? (padL + W - padR) / 2 : padL + (i * (W - padL - padR)) / (pts.length - 1));
  const y = (v: number) => H - padB - (v / max) * (H - padT - padB);
  // Courbe lissée (Catmull-Rom convertie en courbes de Bézier)
  const P = pts.map((p, i) => [x(i), y(p.value)] as const);
  let line = `M${P[0]![0].toFixed(1)},${P[0]![1].toFixed(1)}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] ?? P[i]!, p1 = P[i]!, p2 = P[i + 1]!, p3 = P[i + 2] ?? p2;
    line += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  const area = `${line} L${x(pts.length - 1).toFixed(1)},${H - padB} L${x(0).toFixed(1)},${H - padB} Z`;
  const gid = `g${Math.abs([...w.label].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 100000}`;
  const peak = pts.reduce((bi, p, i) => (p.value > pts[bi]!.value ? i : bi), 0);
  const label = compact(pts[peak]!.value);
  const bw = Math.max(34, label.length * 7 + 14);
  const bx = Math.min(Math.max(x(peak) - bw / 2, padL), W - padR - bw);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full" role="img" aria-label={`${w.label} : ${pts.map((p) => `${p.label} ${fmt(p.value, r.unit)}`).join(", ")}`}>
        <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.4" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        {[0, 0.5, 1].map((f) => <g key={f}><line x1={padL} x2={W - padR} y1={H - padB - f * (H - padT - padB)} y2={H - padB - f * (H - padT - padB)} stroke="#e2e8f0" strokeDasharray={f ? "3 4" : undefined} /><text x={padL - 6} y={H - padB - f * (H - padT - padB) + 3} textAnchor="end" className="fill-slate-400 text-[9px]">{compact(Math.round(max * f))}</text></g>)}
        {pts.length > 1 && <path d={area} fill={`url(#${gid})`} />}
        {pts.length > 1 && <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
        {pts.map((p, i) => <circle key={p.label} cx={x(i)} cy={y(p.value)} r={i === peak ? 4.5 : 3} fill={i === peak ? color : "#fff"} stroke={color} strokeWidth="2"><title>{`${p.label} : ${fmt(p.value, r.unit)}`}</title></circle>)}
        <g><rect x={bx} y={Math.max(1, y(pts[peak]!.value) - 22)} width={bw} height="16" rx="8" fill={color} /><text x={bx + bw / 2} y={Math.max(1, y(pts[peak]!.value) - 22) + 11.5} textAnchor="middle" className="fill-white text-[10px] font-semibold">{label}</text></g>
      </svg>
      <div className="flex justify-between pl-8 pr-2 text-[10px] text-slate-500">{pts.map((p, i) => <span key={`${p.label}-${i}`} className={pts.length > 8 && i % Math.ceil(pts.length / 5) !== 0 ? "invisible" : ""}>{p.label}</span>)}</div>
    </div>
  );
}

/** Répartition en barres de progression avec pourcentage. */
function Bars({ spec, w, rows }: { spec: AppSpec; w: Widget; rows: Row[] }) {
  const r = computeWidget(spec, w, rows);
  if (r.kind !== "series" || r.points.length === 0) return <p className="py-6 text-sm text-slate-600">Pas encore de données.</p>;
  return <BarsPts points={r.points} />;
}
function BarsPts({ points }: { points: { label: string; value: number }[] }) {
  if (points.length === 0) return <p className="py-6 text-sm text-slate-600">Aucune donnée enregistrée.</p>;
  const pts = points.slice(0, 6);
  const total = pts.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <ul className="space-y-3.5">
      {pts.map((p, i) => { const pct = Math.round((p.value / total) * 100); return (
        <li key={p.label}>
          <div className="flex items-center justify-between gap-2 text-xs"><span className="min-w-0 truncate text-slate-700">{p.label}</span><span className="shrink-0 font-semibold text-slate-900">{pct}%</span></div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${p.label} : ${pct}%`}><div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: PALETTE[i % PALETTE.length] }} /></div>
        </li>
      ); })}
    </ul>
  );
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

/** Répartition en anneau (SVG) avec légende chiffrée. */
function Donut({ spec, w, rows }: { spec: AppSpec; w: Widget; rows: Row[] }) {
  const r = computeWidget(spec, w, rows);
  if (r.kind !== "series" || r.points.length === 0) return <p className="py-6 text-sm text-slate-600">Pas encore de données.</p>;
  return <DonutPts title={w.label} points={r.points} />;
}
function DonutPts({ title, points }: { title: string; points: { label: string; value: number }[] }) {
  if (points.length === 0) return <p className="py-6 text-sm text-slate-600">Aucune donnée enregistrée.</p>;
  const w = { label: title };
  const pts = points.slice(0, 6);
  const total = pts.reduce((a, p) => a + p.value, 0) || 1;
  const R = 42, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="flex flex-col items-center gap-4">
      <svg viewBox="0 0 120 120" className="h-32 w-32 shrink-0 -rotate-90" role="img" aria-label={`${w.label} : ${pts.map((p) => `${p.label} ${p.value}`).join(", ")}`}>
        <circle cx="60" cy="60" r={R} fill="none" stroke="#f1f5f9" strokeWidth="16" />
        {pts.map((p, i) => { const len = (p.value / total) * C; const el = <circle key={p.label} cx="60" cy="60" r={R} fill="none" stroke={PALETTE[i % PALETTE.length]} strokeWidth="16" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc}><title>{`${p.label} : ${p.value}`}</title></circle>; acc += len; return el; })}
        <text x="60" y="64" textAnchor="middle" transform="rotate(90 60 60)" className="fill-slate-900 text-[18px] font-bold">{total}</text>
        <text x="60" y="48" textAnchor="middle" transform="rotate(90 60 60)" className="fill-slate-400 text-[8px]">Total</text>
      </svg>
      <ul className="w-full min-w-0 space-y-1.5 text-sm">
        {pts.map((p, i) => <li key={p.label} className="flex items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} /><span className="min-w-0 flex-1 truncate text-slate-700">{p.label}</span><span className="font-medium text-slate-900">{p.value}</span><span className="w-9 text-right text-xs text-slate-400">{Math.round((p.value / total) * 100)}%</span></li>)}
      </ul>
    </div>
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
export function Dashboard2D(props: BoardProps & { live?: LiveDash | null; onZone?: (zone: string) => void }) {
  const { live, onZone, ...rest } = props;
  if (!live || !onZone) return <ClassicBoard {...rest} />;
  const hasClassic = rest.readable.some((k) => (rest.records[k] ?? []).length > 0);
  return (
    <div className="space-y-8">
      <LiveBoard spec={rest.spec} live={live} loading={rest.loading} onZone={onZone} />
      {hasClassic && <ClassicBoard {...rest} embedded />}
    </div>
  );
}

function LiveBoard({ spec, live, loading, onZone }: { spec: AppSpec; live: LiveDash; loading: boolean; onZone: (zone: string) => void }) {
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
        {live.series[0] && <ChartCard className="lg:col-span-2" title={live.series[0].title}><AreaChartPts title={live.series[0].title} unit={live.series[0].unit} points={live.series[0].points} color={PALETTE[0]!} /></ChartCard>}
        {live.breakdowns[0] && <ChartCard title={live.breakdowns[0].title}>{live.breakdowns[0].shape === "donut" ? <DonutPts title={live.breakdowns[0].title} points={live.breakdowns[0].points} /> : <BarsPts points={live.breakdowns[0].points} />}</ChartCard>}
        {live.series[1] && <ChartCard className="lg:col-span-2" title={live.series[1].title}><AreaChartPts title={live.series[1].title} unit={live.series[1].unit} points={live.series[1].points} color={PALETTE[4]!} /></ChartCard>}
        {live.breakdowns[1] && <ChartCard title={live.breakdowns[1].title}>{live.breakdowns[1].shape === "donut" ? <DonutPts title={live.breakdowns[1].title} points={live.breakdowns[1].points} /> : <BarsPts points={live.breakdowns[1].points} />}</ChartCard>}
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
