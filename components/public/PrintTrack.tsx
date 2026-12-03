"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";

type Job = { reference: string; statut: string; client: string; fichier_nom: string; copies: number; couleur: string; recto_verso: string; format: string; finition: string; prix: number | null };
const STEPS = ["Reçu", "En impression", "Prêt", "Retiré"];

/** Suivi du travail par le client : n° de travail, étapes, options choisies ; se met à jour toutes les 10 secondes. */
export function PrintTrack({ slug, token, fresh, demo = false }: { slug: string; token: string; fresh: boolean; demo?: boolean }) {
  const [state, setState] = useState<{ name: string; primary: string; job: Job } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(`/api/public/f/${slug}/suivi?t=${encodeURIComponent(token)}${demo ? "&apercu=1" : ""}`, { cache: "no-store" });
        const b = await r.json();
        if (!alive) return;
        if (!r.ok) return setError(b.error ?? "Travail introuvable.");
        setState(b);
        setError("");
      } catch {
        if (alive) setError("Connexion impossible pour le moment.");
      }
    };
    void load();
    const t = setInterval(load, 10_000);
    return () => { alive = false; clearInterval(t); };
  }, [slug, token, demo]);

  if (error && !state) return <main className="mx-auto max-w-md p-6 text-center"><h1 className="text-xl font-bold text-slate-900">Suivi indisponible</h1><p className="mt-2 text-sm text-slate-600">{error}</p></main>;
  if (!state) return <main className="mx-auto max-w-md p-6 text-center text-sm text-slate-500">Chargement…</main>;
  const { job, primary, name } = state;
  const cancelled = job.statut === "Annulé";
  const at = STEPS.indexOf(job.statut);
  return (
    <main className="mx-auto min-h-dvh max-w-lg bg-slate-50 px-4 pb-10 pt-6">
      <p className="text-center text-sm font-semibold uppercase tracking-wide" style={{ color: primary }}>🖨️ {name}</p>
      {fresh && <p role="status" className="mt-3 rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-center text-sm text-green-900">Fichier envoyé. Gardez cette page : elle montre l&apos;avancement de votre travail.</p>}
      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm">
        <p className="text-xs uppercase tracking-wide text-slate-500">N° de travail</p>
        <p className="mt-1 font-mono text-3xl font-bold tracking-wider text-slate-900">{job.reference}</p>
        <p className="mt-1 text-sm text-slate-600">Donnez ce numéro au comptoir pour retirer votre travail.</p>
      </div>
      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {cancelled ? (
          <p className="text-center font-semibold text-red-700">Ce travail a été annulé. Rapprochez-vous de l&apos;imprimerie.</p>
        ) : (
          <ol className="space-y-3">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-3">
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${i <= at ? "text-white" : "bg-slate-100 text-slate-400"}`} style={i <= at ? { background: primary } : undefined}>{i < at ? <Check className="h-4 w-4" aria-hidden /> : i + 1}</span>
                <span className={i === at ? "font-semibold text-slate-900" : i < at ? "text-slate-700" : "text-slate-400"}>{s === "Prêt" ? "Prêt à retirer" : s}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
        <div className="col-span-2"><dt className="text-xs text-slate-500">Fichier</dt><dd className="break-words font-medium text-slate-900">{job.fichier_nom}</dd></div>
        <div><dt className="text-xs text-slate-500">Copies</dt><dd className="font-medium">{job.copies}</dd></div>
        <div><dt className="text-xs text-slate-500">Couleur</dt><dd className="font-medium">{job.couleur}</dd></div>
        <div><dt className="text-xs text-slate-500">Impression</dt><dd className="font-medium">{job.recto_verso}</dd></div>
        <div><dt className="text-xs text-slate-500">Format</dt><dd className="font-medium">{job.format}</dd></div>
        <div><dt className="text-xs text-slate-500">Finition</dt><dd className="font-medium">{job.finition}</dd></div>
        {job.prix !== null && <div><dt className="text-xs text-slate-500">Prix</dt><dd className="font-medium">{job.prix.toLocaleString("fr-FR")} FCFA</dd></div>}
      </dl>
      <a href={`/f/${slug}`} className="mt-5 block text-center text-sm text-slate-500 underline">Envoyer un autre fichier</a>
    </main>
  );
}
