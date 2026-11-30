"use client";

import { ArrowLeftRight, BarChart3, ChevronLeft, ChevronRight, Maximize2, Minus, Plus, TrendingDown, TrendingUp, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_COUNT, GRANULARITIES, MAX_COUNT, buildBuckets, localDay, pctChange, windows, type Bucket, type ChartEvent, type ChartOpen, type Granularity } from "@/lib/chart-data";

const compact = (n: number) => (Math.abs(n) >= 1_000_000 ? `${(n / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M` : Math.abs(n) >= 10_000 ? `${Math.round(n / 1000).toLocaleString("fr-FR")} k` : n.toLocaleString("fr-FR", { maximumFractionDigits: 1 }));
const money = (n: number, unit?: string) => `${Math.round(n * 100) / 100 === Math.round(n) ? Math.round(n).toLocaleString("fr-FR") : n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;
const PALETTE = ["#2563eb", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4"];

/** Pastille de variation en pourcentage (vert : hausse, rouge : baisse). `goodIsDown` inverse les couleurs (ex. dépenses). */
export function Delta({ pct, goodIsDown = false, suffix }: { pct: number | null; goodIsDown?: boolean; suffix?: string }) {
  if (pct === null) return <span className="text-[11px] text-slate-400">Pas de base de comparaison{suffix ? "" : ""}</span>;
  const up = pct >= 0;
  const good = goodIsDown ? !up : up;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${pct === 0 ? "bg-slate-100 text-slate-600" : good ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
      {up ? <TrendingUp className="h-3 w-3" aria-hidden /> : <TrendingDown className="h-3 w-3" aria-hidden />}
      {up ? "+" : ""}{pct.toLocaleString("fr-FR")} %{suffix ? ` ${suffix}` : ""}
    </span>
  );
}

/** Liste des opérations qui composent une valeur : chaque ligne ouvre la fiche ou la zone d'origine. */
export function DetailList({ title, total, unit, events, onOpen, showValue = true }: { title: string; total?: number; unit?: string; events: ChartEvent[]; onOpen: (o: ChartOpen) => void; showValue?: boolean }) {
  const [all, setAll] = useState(false);
  const shown = all ? events : events.slice(0, 6);
  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3" aria-live="polite">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="text-sm font-semibold capitalize text-slate-900">{title}</p>
        {total !== undefined && <p className="text-sm font-bold text-slate-900">{money(total, unit)}</p>}
      </div>
      <p className="text-[11px] text-slate-500">{events.length} opération{events.length > 1 ? "s" : ""}{total !== undefined ? " : le total est la somme des lignes ci-dessous" : ""}. Touchez une ligne pour l&apos;ouvrir.</p>
      {events.length === 0 ? <p className="mt-2 text-sm text-slate-600">Aucune opération enregistrée sur cette période.</p> : (
        <ul className="mt-2 divide-y divide-slate-200">
          {shown.map((e) => (
            <li key={e.id}>
              <button onClick={() => onOpen(e.open)} className="flex w-full items-center gap-3 py-2 text-left hover:bg-white">
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-900">{e.label}</span><span className="block truncate text-xs text-slate-500">{[localDay(e.at) && new Date(`${localDay(e.at)}T12:00:00`).toLocaleDateString("fr-FR"), e.detail].filter(Boolean).join(" · ")}</span></span>
                {showValue && <span className="shrink-0 text-sm font-semibold text-slate-900">{money(e.value, unit)}</span>}
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {events.length > 6 && <button onClick={() => setAll((a) => !a)} className="mt-2 text-xs font-semibold text-blue-700 hover:underline">{all ? "Réduire" : `Voir les ${events.length - 6} autres`}</button>}
    </div>
  );
}

type Props = { title: string; unit?: string; events: ChartEvent[]; color?: string; onOpen: (o: ChartOpen) => void; demo?: boolean; /** Pour les dépenses : une baisse est une bonne nouvelle. */ goodIsDown?: boolean; defaultGran?: Granularity };

/**
 * Graphique interactif : période (jour/semaine/mois/année), comparaison avec la période précédente, variations en %,
 * infobulle au toucher, zoom et déplacement, plein écran, et détail des opérations de la valeur sélectionnée.
 */
export function InteractiveChart(props: Props) {
  const { events, defaultGran = "mois" } = props;
  const [gran, setGran] = useState<Granularity>(defaultGran);
  const [count, setCount] = useState(DEFAULT_COUNT[defaultGran]);
  const [offset, setOffset] = useState(0);
  const [compare, setCompare] = useState(false);
  const [bars, setBars] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const all = useMemo(() => buildBuckets(events, gran), [events, gran]);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [full]);

  const pickGran = (g: Granularity) => { setGran(g); setCount(DEFAULT_COUNT[g]); setOffset(0); setSel(null); };
  const zoom = (factor: number) => setCount((c) => { const n = Math.min(MAX_COUNT[gran], Math.max(4, Math.round(c * factor))); setOffset((o) => Math.min(o, Math.max(0, all.length - n))); return n; });
  const pan = (d: number) => setOffset((o) => Math.min(Math.max(0, all.length - count), Math.max(0, o + d)));
  const body = (expanded: boolean) => (
    <ChartBody {...props} all={all} gran={gran} count={count} offset={offset} compare={compare} bars={bars} sel={sel} expanded={expanded}
      onGran={pickGran} onZoom={zoom} onPan={pan} onCompare={() => setCompare((c) => !c)} onBars={() => setBars((b) => !b)} onSel={setSel} onFull={() => setFull(!expanded)} setCountDirect={(n) => { setCount(Math.min(MAX_COUNT[gran], Math.max(4, n))); setOffset((o) => Math.min(o, Math.max(0, all.length - Math.max(4, n)))); }} />
  );
  return (
    <>
      {body(false)}
      {full && (
        <div className="fixed inset-0 z-[70] overflow-auto bg-white p-4 sm:p-8" role="dialog" aria-modal="true" aria-label={`${props.title} en plein écran`}>
          <div className="mx-auto max-w-5xl">{body(true)}</div>
        </div>
      )}
    </>
  );
}

type BodyProps = Props & {
  all: Bucket[]; gran: Granularity; count: number; offset: number; compare: boolean; bars: boolean; sel: string | null; expanded: boolean;
  onGran: (g: Granularity) => void; onZoom: (f: number) => void; onPan: (d: number) => void; onCompare: () => void; onBars: () => void; onSel: (k: string | null) => void; onFull: () => void; setCountDirect: (n: number) => void;
};

function ChartBody({ title, unit, color = PALETTE[0]!, onOpen, demo, goodIsDown, all, gran, count, offset, compare, bars, sel, expanded, onGran, onZoom, onPan, onCompare, onBars, onSel, onFull, setCountDirect }: BodyProps) {
  const { cur, prev, curTotal, prevTotal, pct } = windows(all, count, offset);
  const [hover, setHover] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; off: number; moved: boolean } | null>(null);
  const pointers = useRef(new Map<number, number>());
  const pinch = useRef<{ d: number; n: number } | null>(null);

  const W = 360, H = expanded ? 280 : 180, padL = 42, padR = 12, padT = 18, padB = 24;
  const n = cur.length;
  const plotW = W - padL - padR;
  const step = plotW / Math.max(1, n);
  const max = Math.max(1, ...cur.map((b) => b.value), ...(compare ? prev.map((b) => b.value) : [0]));
  const x = (i: number) => padL + (i + 0.5) * step;
  const y = (v: number) => H - padB - (v / max) * (H - padT - padB);
  const align = cur.length - prev.length;
  const activeKey = hover ?? sel;
  const ai = cur.findIndex((b) => b.key === activeKey);
  const active = ai >= 0 ? cur[ai]! : null;
  const selected = sel ? all.find((b) => b.key === sel) ?? null : null;
  const hasData = all.some((b) => b.value !== 0 || b.count > 0);

  // Ctrl + molette (ordinateur) : zoom ; écouteur natif pour pouvoir bloquer le zoom de la page.
  const zoomRef = useRef(onZoom);
  zoomRef.current = onZoom;
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const h = (e: WheelEvent) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomRef.current(e.deltaY > 0 ? 1.25 : 0.8); } };
    el.addEventListener("wheel", h, { passive: false });
    return () => el.removeEventListener("wheel", h);
  }, []);

  const indexAt = (clientX: number) => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r || !r.width) return -1;
    const xv = ((clientX - r.left) / r.width) * W;
    return Math.min(n - 1, Math.max(0, Math.floor((xv - padL) / step)));
  };
  const down = (e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, e.clientX);
    if (pointers.current.size === 2) { const [a, b] = [...pointers.current.values()] as [number, number]; pinch.current = { d: Math.abs(a - b) || 1, n: count }; drag.current = null; }
    else drag.current = { x: e.clientX, off: offset, moved: false };
  };
  const move = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) { if (e.pointerType === "mouse") { const i = indexAt(e.clientX); setHover(i >= 0 ? cur[i]?.key ?? null : null); } return; }
    pointers.current.set(e.pointerId, e.clientX);
    if (pointers.current.size === 2 && pinch.current) { const [a, b] = [...pointers.current.values()] as [number, number]; setCountDirect(Math.round(pinch.current.n * (pinch.current.d / (Math.abs(a - b) || 1)))); return; }
    const d = drag.current;
    if (!d) return;
    const r = svgRef.current?.getBoundingClientRect();
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 8) d.moved = true;
    if (d.moved && r) {
      const per = (r.width * step) / W;
      const target = Math.round(dx / per) + d.off;
      onPan(target - offset);
    }
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (d && !d.moved) { const i = indexAt(e.clientX); const k = i >= 0 ? cur[i]?.key : null; if (k) onSel(sel === k ? null : k); }
    drag.current = null;
  };
  const key = (e: React.KeyboardEvent) => {
    const i = Math.max(0, cur.findIndex((b) => b.key === (sel ?? cur[n - 1]?.key)));
    if (e.key === "ArrowLeft") { e.preventDefault(); onSel(cur[Math.max(0, i - 1)]?.key ?? null); }
    if (e.key === "ArrowRight") { e.preventDefault(); onSel(cur[Math.min(n - 1, i + 1)]?.key ?? null); }
    if (e.key === "Escape") onSel(null);
  };

  // Courbe lissée
  const pts = cur.map((b, i) => [x(i), y(b.value)] as const);
  const curve = (P: readonly (readonly [number, number])[]) => {
    if (P.length === 0) return "";
    let d = `M${P[0]![0].toFixed(1)},${P[0]![1].toFixed(1)}`;
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[i - 1] ?? P[i]!, p1 = P[i]!, p2 = P[i + 1]!, p3 = P[i + 2] ?? p2;
      // Points de contrôle bornés entre les deux valeurs voisines : la courbe ne dépasse jamais ses points (pas de valeur négative fictive).
      const lo = Math.min(p1[1], p2[1]), hi = Math.max(p1[1], p2[1]);
      const c1 = Math.min(hi, Math.max(lo, p1[1] + (p2[1] - p0[1]) / 6));
      const c2 = Math.min(hi, Math.max(lo, p2[1] - (p3[1] - p1[1]) / 6));
      d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${c1.toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${c2.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d;
  };
  const line = curve(pts);
  const area = pts.length > 1 ? `${line} L${pts[pts.length - 1]![0].toFixed(1)},${H - padB} L${pts[0]![0].toFixed(1)},${H - padB} Z` : "";
  const prevPts = prev.map((b, i) => [x(i + align), y(b.value)] as const);
  const gid = `ic${Math.abs([...title].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 100000}${expanded ? "x" : ""}`;
  const labelEvery = Math.ceil(n / (expanded ? 10 : 6));
  const tipLeft = active ? Math.min(80, Math.max(20, (x(ai) / W) * 100)) : 50;
  const prevBucket = ai > 0 ? cur[ai - 1] : ai === 0 ? all[all.indexOf(cur[0]!) - 1] : undefined;
  const cmpBucket = active && compare ? prev[ai - align] : undefined;
  const periodWord = gran === "jour" ? "jours" : gran === "semaine" ? "semaines" : gran === "mois" ? "mois" : "ans";

  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${expanded ? "border-0 shadow-none" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {demo && <span className="mt-0.5 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">Données de démonstration</span>}
        </div>
        <button onClick={onFull} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50" aria-label={expanded ? "Fermer le plein écran" : "Agrandir le graphique en plein écran"}>
          {expanded ? <X className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg bg-slate-100 p-0.5" role="tablist" aria-label="Période">
          {GRANULARITIES.map((g) => <button key={g.id} role="tab" aria-selected={gran === g.id} onClick={() => onGran(g.id)} className={`min-h-8 rounded-md px-2.5 text-xs font-medium transition ${gran === g.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{g.label}</button>)}
        </div>
        <button onClick={onCompare} aria-pressed={compare} className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${compare ? "border-blue-300 bg-blue-50 text-blue-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}><ArrowLeftRight className="h-3.5 w-3.5" aria-hidden />Comparer</button>
        <div className="ml-auto inline-flex items-center gap-1">
          <button onClick={onBars} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50" aria-label={bars ? "Afficher en courbe" : "Afficher en barres"} aria-pressed={bars}><BarChart3 className="h-4 w-4" aria-hidden /></button>
          <button onClick={() => onZoom(1.4)} disabled={count >= MAX_COUNT[gran]} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40" aria-label="Voir plus de périodes (dézoomer)"><Minus className="h-4 w-4" aria-hidden /></button>
          <button onClick={() => onZoom(0.7)} disabled={count <= 4} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40" aria-label="Voir moins de périodes (zoomer)"><Plus className="h-4 w-4" aria-hidden /></button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="text-2xl font-bold text-slate-900">{money(curTotal, unit)}</p>
        <Delta pct={pct} goodIsDown={goodIsDown} suffix={`vs ${count} ${periodWord} précédents`} />
        {compare && <span className="text-xs text-slate-500">Avant : {money(prevTotal, unit)}</span>}
      </div>

      {!hasData ? (
        <p className="py-8 text-center text-sm text-slate-600">Aucune donnée enregistrée pour l&apos;instant. Le graphique se remplira dès la première opération.</p>
      ) : (
        <div className="relative mt-2">
          {active && (
            <div className="pointer-events-none absolute top-0 z-10 w-max max-w-[70%] -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg" style={{ left: `${tipLeft}%` }} role="status">
              <p className="font-medium capitalize text-slate-300">{active.long}</p>
              <p className="text-sm font-bold">{money(active.value, unit)}</p>
              <p className="text-slate-300">{active.count} opération{active.count > 1 ? "s" : ""}</p>
              {prevBucket && <p className="text-slate-300">vs {prevBucket.label} : <b className={pctChange(active.value, prevBucket.value) === null ? "" : (pctChange(active.value, prevBucket.value)! >= 0) !== !!goodIsDown ? "text-emerald-300" : "text-red-300"}>{pctChange(active.value, prevBucket.value) === null ? "—" : `${pctChange(active.value, prevBucket.value)! >= 0 ? "+" : ""}${pctChange(active.value, prevBucket.value)} %`}</b></p>}
              {cmpBucket && <p className="text-slate-300">Période précédente : {money(cmpBucket.value, unit)}</p>}
            </div>
          )}
          <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className={`w-full select-none ${expanded ? "h-[52vh]" : "h-48"}`} style={{ touchAction: "pan-y" }} tabIndex={0} role="img" aria-label={`${title} : ${cur.map((b) => `${b.long} ${money(b.value, unit)}`).join(", ")}`}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => setHover(null)} onKeyDown={key}>
            <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.35" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
            {[0, 0.5, 1].map((f) => <g key={f}><line x1={padL} x2={W - padR} y1={y(max * f)} y2={y(max * f)} stroke="#e2e8f0" strokeDasharray={f ? "3 4" : undefined} /><text x={padL - 6} y={y(max * f) + 3} textAnchor="end" className="fill-slate-400 text-[9px]">{compact(max * f)}</text></g>)}
            {active && <rect x={x(ai) - step / 2} y={padT - 6} width={step} height={H - padT - padB + 6} fill={color} opacity="0.08" rx="4" />}
            <g key={`${gran}-${offset}-${count}-${bars}-${compare}`} className="chart-reveal">
              {compare && prevPts.length > 1 && <path d={curve(prevPts)} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" />}
              {bars
                ? cur.map((b, i) => <rect key={b.key} className="chart-bar" x={x(i) - Math.min(step * 0.31, 16)} width={Math.min(step * 0.62, 32)} y={y(b.value)} height={Math.max(0, H - padB - y(b.value))} rx="3" fill={color} opacity={activeKey && b.key !== activeKey ? 0.45 : 1} />)
                : <>
                    {area && <path d={area} fill={`url(#${gid})`} />}
                    {pts.length > 1 && <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
                    {cur.map((b, i) => (n <= 24 || b.key === activeKey) && <circle key={b.key} cx={x(i)} cy={y(b.value)} r={b.key === activeKey ? 5 : 3} fill={b.key === activeKey ? color : "#fff"} stroke={color} strokeWidth="2" />)}
                  </>}
            </g>
            {cur.map((b, i) => (i % labelEvery === 0 || i === n - 1 && n % labelEvery === 1) && <text key={b.key} x={x(i)} y={H - 6} textAnchor="middle" className={`text-[9px] ${b.key === sel ? "fill-slate-900 font-semibold" : "fill-slate-500"}`}>{b.label}</text>)}
          </svg>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
            <button onClick={() => onPan(Math.max(1, Math.round(count / 2)))} disabled={offset >= all.length - count} className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded px-1.5 py-1 hover:bg-slate-100 disabled:opacity-40" aria-label="Périodes plus anciennes"><ChevronLeft className="h-3.5 w-3.5" aria-hidden />Plus ancien</button>
            <span className="hidden min-w-0 truncate px-1 sm:inline">{sel ? "Touchez à nouveau pour fermer le détail" : "Touchez un point · glissez · pincez pour zoomer"}</span>
            <button onClick={() => onPan(-Math.max(1, Math.round(count / 2)))} disabled={offset === 0} className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded px-1.5 py-1 hover:bg-slate-100 disabled:opacity-40" aria-label="Périodes plus récentes">Plus récent<ChevronRight className="h-3.5 w-3.5" aria-hidden /></button>
          </div>
        </div>
      )}

      {selected && <DetailList title={selected.long} total={selected.value} unit={unit} events={selected.events} onOpen={onOpen} />}
    </section>
  );
}
