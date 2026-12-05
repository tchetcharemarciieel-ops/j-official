import type { VBlock, Visual } from "@/lib/formation-visuals";

/** Pastille orange numérotée : renvoie à l'étape du même numéro dans la leçon. */
function Pin({ n }: { n?: number }) {
  if (!n) return null;
  return <span aria-hidden className="absolute -left-7 top-0.5 z-10 grid h-6 w-6 place-items-center rounded-full bg-orange-500 text-xs font-bold text-white shadow ring-2 ring-white">{n}</span>;
}

const TONE = { ok: "text-emerald-700", warn: "text-amber-700", bad: "text-red-700" } as const;
const NOTE = { info: "bg-sky-50 text-sky-900 border-sky-200", ok: "bg-emerald-50 text-emerald-900 border-emerald-200", warn: "bg-amber-50 text-amber-900 border-amber-200" } as const;

function Block({ b }: { b: VBlock }) {
  switch (b.t) {
    case "input":
      return <div><p className="text-[11px] font-medium text-slate-500">{b.label}</p><p className="mt-0.5 truncate rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800">{b.value ?? " "}</p></div>;
    case "text":
      return <div><p className="text-[11px] font-medium text-slate-500">{b.label}</p><p className="mt-0.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm leading-snug text-slate-800">{b.value}</p></div>;
    case "btn":
      return <p className={`rounded-xl px-3 py-2.5 text-center text-sm font-semibold ${b.tone === "ghost" ? "border border-slate-300 bg-white text-slate-800" : b.tone === "green" ? "bg-emerald-600 text-white" : "bg-blue-600 text-white"}`}>{b.label}</p>;
    case "btns":
      return <div className="grid grid-cols-2 gap-2">{b.items.map((i) => <p key={i} className="rounded-xl border border-slate-300 bg-white px-2 py-2.5 text-center text-sm font-medium text-slate-800">{i}</p>)}</div>;
    case "chips":
      return <div className="flex flex-wrap gap-1.5">{b.items.map((i, k) => <span key={i} className={`rounded-full border px-3 py-1 text-xs font-medium ${k === b.active ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700"}`}>{i}</span>)}</div>;
    case "rows":
      return (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {b.rows.map(([l, r, tone]) => <li key={l + (r ?? "")} className="flex items-center justify-between gap-3 px-3 py-2 text-sm"><span className="min-w-0 truncate text-slate-800">{l}</span>{r && <span className={`shrink-0 text-xs font-medium ${tone ? TONE[tone] : "text-slate-500"}`}>{r}</span>}</li>)}
        </ul>
      );
    case "stats":
      return <div className="grid grid-cols-2 gap-2">{b.items.map(([l, v]) => <div key={l} className="rounded-xl border border-slate-200 bg-white px-3 py-2"><p className="truncate text-[11px] text-slate-500">{l}</p><p className="text-base font-bold text-slate-900">{v}</p></div>)}</div>;
    case "bars": {
      const max = Math.max(1, ...b.values);
      return <div className="flex h-20 items-end gap-1.5 rounded-xl border border-slate-200 bg-white px-3 pb-1.5 pt-2">{b.values.map((v, i) => <div key={i} className="flex flex-1 flex-col items-center justify-end gap-0.5"><div className="w-full rounded-t bg-blue-500" style={{ height: `${Math.max(3, (v / max) * 48)}px` }} />{b.labels && <span className="text-[9px] text-slate-400">{b.labels[i]}</span>}</div>)}</div>;
    }
    case "qr":
      return (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
          <svg viewBox="0 0 21 21" className="h-16 w-16 shrink-0" aria-hidden shapeRendering="crispEdges"><rect width="21" height="21" fill="#fff" />{QR.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0f172a" />)}</svg>
          <p className="min-w-0 break-words text-xs font-medium text-slate-700">{b.label ?? "QR code"}</p>
        </div>
      );
    case "check":
      return <ul className="space-y-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2">{b.items.map(([l, on]) => <li key={l} className="flex items-center gap-2 text-sm text-slate-800"><span className={`grid h-5 w-5 shrink-0 place-items-center rounded border text-xs font-bold ${on ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white text-transparent"}`}>✓</span>{l}</li>)}</ul>;
    case "note":
      return <p className={`rounded-xl border px-3 py-2 text-xs leading-snug ${NOTE[b.tone ?? "info"]}`}>{b.text}</p>;
    case "file":
      return <p className="flex items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"><span aria-hidden>📄</span><span className="min-w-0 truncate">{b.name}</span></p>;
    case "flow":
      return (
        <ol className="flex items-center gap-1 overflow-hidden rounded-xl border border-slate-200 bg-white px-2 py-2">
          {b.steps.map((s, i) => <li key={s} className="flex min-w-0 flex-1 items-center gap-1"><span className={`min-w-0 flex-1 truncate rounded-full px-2 py-1 text-center text-[11px] font-medium ${i === b.active ? "bg-blue-600 text-white" : i < b.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"}`}>{s}</span>{i < b.steps.length - 1 && <span aria-hidden className="text-slate-300">›</span>}</li>)}
        </ol>
      );
  }
}

/** Motif de QR code décoratif (pas un vrai code). */
const QR: [number, number][] = (() => {
  const out: [number, number][] = [];
  const finder = (ox: number, oy: number) => { for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if (i === 0 || j === 0 || i === 6 || j === 6 || (i > 1 && i < 5 && j > 1 && j < 5)) out.push([ox + i, oy + j]); };
  finder(0, 0); finder(14, 0); finder(0, 14);
  let seed = 7;
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) { if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue; seed = (seed * 1103515245 + 12345) & 0x7fffffff; if (seed % 100 < 46) out.push([x, y]); }
  return out;
})();

/** Maquette d'écran d'une leçon : les pastilles orange correspondent aux étapes numérotées. */
export function LessonVisual({ visual }: { visual: Visual }) {
  return (
    <figure className="mt-3" aria-label={`Illustration : ${visual.title}`}>
      <div className="mx-auto max-w-sm rounded-2xl border border-slate-200 bg-slate-50 p-3 shadow-sm">
        <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600"><span aria-hidden className="h-2 w-2 rounded-full bg-red-400" /><span aria-hidden className="h-2 w-2 rounded-full bg-amber-400" /><span aria-hidden className="h-2 w-2 rounded-full bg-emerald-400" /><span className="ml-1 truncate">{visual.title}</span></p>
        <div className="space-y-3 pl-7" aria-hidden>
          {visual.blocks.map((b, i) => <div key={i} className="relative"><Pin n={b.n} /><Block b={b} /></div>)}
        </div>
      </div>
      <figcaption className="mt-1.5 text-center text-[11px] text-slate-500">Aperçu simplifié de l&apos;écran. Les pastilles orange correspondent aux étapes ci-dessous.</figcaption>
    </figure>
  );
}
