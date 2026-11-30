"use client";

import { useState } from "react";
import type { ChartEvent, ChartOpen } from "@/lib/chart-data";
import { DetailList } from "./InteractiveChart";

const PALETTE = ["#2563eb", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4"];

/**
 * Répartition (anneau ou barres) : toucher une part montre exactement les fiches ou opérations qui la composent,
 * chacune ouvrant sa fiche ou sa zone d'origine.
 */
export function BreakdownChart({ title, shape, points, items, unit, onOpen, showValue = false }: { title: string; shape: "donut" | "bars"; points: { label: string; value: number }[]; items?: Record<string, ChartEvent[]>; unit?: string; onOpen: (o: ChartOpen) => void; showValue?: boolean }) {
  const [sel, setSel] = useState<string | null>(null);
  const pts = points.slice(0, 6);
  if (pts.length === 0) return <p className="py-6 text-sm text-slate-600">Aucune donnée enregistrée.</p>;
  const total = pts.reduce((a, p) => a + p.value, 0) || 1;
  const toggle = (l: string) => setSel((s) => (s === l ? null : l));
  const R = 42, C = 2 * Math.PI * R;
  let acc = 0;
  const chosen = sel ? pts.find((p) => p.label === sel) : null;
  return (
    <div>
      {shape === "donut" ? (
        <div className="flex flex-col items-center gap-4">
          <svg viewBox="0 0 120 120" className="h-36 w-36 shrink-0 -rotate-90" role="img" aria-label={`${title} : ${pts.map((p) => `${p.label} ${p.value}`).join(", ")}`}>
            <circle cx="60" cy="60" r={R} fill="none" stroke="#f1f5f9" strokeWidth="16" />
            {pts.map((p, i) => {
              const len = (p.value / total) * C;
              const el = (
                <circle key={p.label} cx="60" cy="60" r={R} fill="none" stroke={PALETTE[i % PALETTE.length]} strokeWidth={sel === p.label ? 20 : 16} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} opacity={sel && sel !== p.label ? 0.35 : 1} className="cursor-pointer transition-all duration-300" onClick={() => toggle(p.label)} tabIndex={0} role="button" aria-label={`${p.label} : ${p.value}. Voir le détail`} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && toggle(p.label)}>
                  <title>{`${p.label} : ${p.value} (${Math.round((p.value / total) * 100)} %)`}</title>
                </circle>
              );
              acc += len;
              return el;
            })}
            <g transform="rotate(90 60 60)">
              <text x="60" y="52" textAnchor="middle" className="fill-slate-400 text-[8px]">{chosen ? chosen.label.slice(0, 14) : "Total"}</text>
              <text x="60" y="68" textAnchor="middle" className="fill-slate-900 text-[16px] font-bold">{chosen ? chosen.value.toLocaleString("fr-FR") : Math.round(total).toLocaleString("fr-FR")}</text>
            </g>
          </svg>
          <ul className="w-full min-w-0 space-y-1 text-sm">
            {pts.map((p, i) => (
              <li key={p.label}>
                <button onClick={() => toggle(p.label)} aria-pressed={sel === p.label} className={`flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-slate-50 ${sel === p.label ? "bg-slate-100" : ""}`}>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
                  <span className="min-w-0 flex-1 truncate text-slate-700">{p.label}</span>
                  <span className="font-medium text-slate-900">{p.value.toLocaleString("fr-FR")}</span>
                  <span className="w-9 text-right text-xs text-slate-400">{Math.round((p.value / total) * 100)}%</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="space-y-2">
          {pts.map((p, i) => {
            const pct = Math.round((p.value / total) * 100);
            return (
              <li key={p.label}>
                <button onClick={() => toggle(p.label)} aria-pressed={sel === p.label} className={`block w-full rounded-lg px-1.5 py-1 text-left hover:bg-slate-50 ${sel === p.label ? "bg-slate-100" : ""}`}>
                  <span className="flex items-center justify-between gap-2 text-xs"><span className="min-w-0 truncate text-slate-700">{p.label}</span><span className="shrink-0 font-semibold text-slate-900">{p.value.toLocaleString("fr-FR")} · {pct}%</span></span>
                  <span className="mt-1 block h-2 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: PALETTE[i % PALETTE.length] }} /></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {chosen && <DetailList title={`${chosen.label} (${chosen.value.toLocaleString("fr-FR")})`} events={items?.[chosen.label] ?? []} unit={unit} showValue={showValue} onOpen={onOpen} />}
    </div>
  );
}
