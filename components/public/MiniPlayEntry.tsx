"use client";

import Link from "next/link";
import { Lock, Play } from "lucide-react";
import { useEffect, useState } from "react";

/** Dernière commande de cet appareil pour ce restaurant (moins de 12 h) : elle ouvre MiniPlay. */
function lastOrder(slug: string): string | null {
  try {
    const list = JSON.parse(localStorage.getItem(`msr:orders:${slug}`) ?? "[]") as { t: string; at: string }[];
    const o = list.find((x) => Date.now() - Date.parse(x.at) < 12 * 3600_000);
    return o?.t ?? null;
  } catch {
    return null;
  }
}

/**
 * Entrée MiniPlay du menu en ligne : jouable dès que le client a passé commande (sa commande reste suivie pendant
 * les parties), sinon une invitation à commander pour débloquer les jeux.
 */
export function MiniPlayEntry({ slug, demo }: { slug: string; demo: boolean }) {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => { setToken(lastOrder(slug)); }, [slug]);
  const body = (
    <>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-white" style={{ background: token ? "radial-gradient(circle at 30% 25%,#ff2d55,#9b1030)" : "radial-gradient(circle at 30% 25%,#3b4a8a,#1b2455)", boxShadow: token ? "0 0 16px #ff2d55aa" : "none" }} aria-hidden>
        {token ? <Play className="ml-0.5 h-5 w-5" /> : <Lock className="h-5 w-5" />}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-base font-black tracking-widest"><span>MINI</span><span style={{ color: "#ff2d55" }}>PLAY</span> <span className="text-[11px] font-bold tracking-wider text-cyan-300">ARCADE</span></span>
        <span className="block text-xs text-cyan-100/85">{token ? "Air Hockey, Pong, Pinball… Jouez pendant que vous attendez." : "7 jeux, classement du jour. Disponible dès que vous avez commandé."}</span>
      </span>
      {token && <span className="rounded-full bg-cyan-400 px-3 py-1.5 text-xs font-black text-[#041030]">JOUER</span>}
    </>
  );
  const style = { background: "linear-gradient(135deg,#050c33,#0b2a8a)", border: `1px solid ${token ? "#22d3ee99" : "#3b82f644"}`, boxShadow: token ? "0 0 20px #22d3ee44" : "none", opacity: token ? 1 : 0.9 } as const;
  return (
    <div className="mx-auto max-w-2xl px-3 pt-3">
      {token ? (
        <Link href={`/r/${slug}/suivi/${token}/play${demo ? "?demo=1" : ""}`} className="flex items-center gap-3 rounded-2xl px-4 py-3 text-white transition active:scale-[0.98]" style={style}>{body}</Link>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl px-4 py-3 text-white" style={style} role="note">{body}</div>
      )}
    </div>
  );
}
