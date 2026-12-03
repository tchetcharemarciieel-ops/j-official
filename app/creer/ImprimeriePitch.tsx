"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/Toaster";
import { api, ApiError } from "@/lib/fetcher";

/** Création de MiniSoft Imprimerie : un nom suffit, le logiciel est créé à partir du modèle « Imprimerie et copy-shop ». */
export function ImprimeriePitch({ embedded = false, onCancel }: { embedded?: boolean; onCancel?: () => void } = {}) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create() {
    setBusy(true);
    setError("");
    try {
      const r = await api<{ id: string }>("/api/projects", { body: { templateId: "imprimerie", name: name.trim() } });
      toast("success", "Votre logiciel d'imprimerie est créé.");
      router.push(`/projets/${r.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) router.push(`/connexion?next=${encodeURIComponent("/creer?logiciel=imprimerie")}`);
      setError(e instanceof Error ? e.message : "Création impossible.");
      setBusy(false);
    }
  }

  return (
    <form className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={(e) => (e.preventDefault(), void create())}>
      <label className="block">
        <span className="label">Nom de l&apos;imprimerie *</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} placeholder="Ex. Copy Express Bangui" autoFocus={embedded} required />
      </label>
      <p className="text-xs text-slate-500">Vous recevrez un QR code à afficher dans votre boutique : vos clients y envoient leurs fichiers et choisissent leurs options.</p>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={busy || name.trim().length < 2}>{busy ? "Création…" : "Créer mon imprimerie"}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Annuler</button>}
      </div>
    </form>
  );
}
