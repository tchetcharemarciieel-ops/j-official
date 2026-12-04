"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { TRACK_STEPS, type PublicOrder, type TrackStep } from "@/lib/venue/online";

/** Étapes de la commande telles que MiniPlay Arcade les affiche (reçue, en préparation, prête, servie). */
const STATUS: Record<TrackStep, "received" | "preparing" | "ready" | "served"> = { recue: "received", payee: "received", acceptee: "received", preparation: "preparing", prete: "ready", servie: "served" };

/**
 * Affiche MiniPlay Arcade en plein écran et lui transmet l'état réel de la commande (suivi automatique, alerte
 * « prête » / « servie »). Les jeux n'agissent jamais sur la commande : elle continue côté restaurant.
 */
export function MiniPlayHost({ slug, token, demo }: { slug: string; token: string; demo: boolean }) {
  const router = useRouter();
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const last = useRef<string>("");

  const push = useCallback((msg: unknown) => {
    try { frame.current?.contentWindow?.postMessage(msg, window.location.origin); } catch { /* rien */ }
  }, []);

  const poll = useCallback(async () => {
    try {
      const r = await fetch(`/api/public/track/${token}?r=${encodeURIComponent(slug)}${demo ? "&demo=1" : ""}`, { cache: "no-store" });
      if (!r.ok) return;
      const o = ((await r.json()) as { order: PublicOrder }).order;
      if (o.cancelled) { if (last.current !== "x") { last.current = "x"; push({ type: "miniplay:clear" }); } return; }
      const step = [...TRACK_STEPS].reverse().find((s) => o.steps[s]) ?? "recue";
      const key = `${o.number}:${STATUS[step]}`;
      // Le message est renvoyé à chaque passage (le jeu ne notifie que les changements) ; l'état reste ainsi à jour même après un rechargement.
      last.current = key;
      push({ type: "miniplay:order", order: { id: o.number, status: STATUS[step], table: o.table ?? "", eta: null } });
    } catch { /* réseau momentané : prochain passage */ }
  }, [slug, token, demo, push]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const t = (e.data as { type?: string } | null)?.type;
      if (t === "miniplay:ready") { ready.current = true; void poll(); }
      if (t === "miniplay:close") router.replace(`/r/${slug}/suivi/${token}${demo ? "?demo=1" : ""}`);
    };
    window.addEventListener("message", onMsg);
    const t = setInterval(() => { if (document.visibilityState === "visible" && ready.current) void poll(); }, 4000);
    const wake = () => document.visibilityState === "visible" && ready.current && void poll();
    document.addEventListener("visibilitychange", wake);
    return () => { window.removeEventListener("message", onMsg); clearInterval(t); document.removeEventListener("visibilitychange", wake); };
  }, [poll, router, slug, token, demo]);

  return <iframe ref={frame} title="MiniPlay Arcade" src={`/miniplay?r=${encodeURIComponent(slug)}&t=${encodeURIComponent(token)}${demo ? "&demo=1" : ""}`} className="fixed inset-0 h-full w-full border-0" allow="autoplay; fullscreen; vibrate" />;
}
