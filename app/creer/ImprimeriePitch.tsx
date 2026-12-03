"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { shrinkLogo } from "@/components/imprimerie/logo";
import { useToast } from "@/components/Toaster";
import { api, ApiError } from "@/lib/fetcher";
import { PRINT_CURRENCIES } from "@/lib/print/model";

/** Création de MiniSoft Imprimerie : nom, coordonnées, devise, tarifs par page et logo ; le reste se règle ensuite. */
export function ImprimeriePitch({ embedded = false, onCancel }: { embedded?: boolean; onCancel?: () => void } = {}) {
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState({ name: "", adresse: "", telephone: "", devise: "XAF", prix_nb: "", prix_couleur: "" });
  const [logo, setLogo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const price = (v: string) => (v.trim() === "" ? null : Number(v));

  async function create() {
    const nb = price(f.prix_nb);
    const co = price(f.prix_couleur);
    if ((nb !== null && !(nb >= 0)) || (co !== null && !(co >= 0))) return setError("Les prix doivent être des nombres positifs.");
    setBusy(true);
    setError("");
    try {
      const r = await api<{ id: string }>("/api/projects", { body: { imprimerie: { name: f.name.trim(), adresse: f.adresse, telephone: f.telephone, devise: f.devise, prix_nb: nb, prix_couleur: co, logo } } });
      toast("success", "Votre logiciel d'imprimerie est créé.");
      router.push(`/projets/${r.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) router.push(`/connexion?next=${encodeURIComponent("/creer?logiciel=imprimerie")}`);
      setError(e instanceof Error ? e.message : "Création impossible.");
      setBusy(false);
    }
  }

  return (
    <form className="mt-1 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2" onSubmit={(e) => (e.preventDefault(), void create())}>
      <label className="block sm:col-span-2"><span className="label">Nom de l&apos;imprimerie *</span><input className="input" value={f.name} onChange={(e) => set("name", e.target.value)} minLength={2} maxLength={80} placeholder="Ex. Copy Express Bangui" autoFocus={embedded} required /></label>
      <label className="block sm:col-span-2"><span className="label">Adresse</span><input className="input" value={f.adresse} onChange={(e) => set("adresse", e.target.value)} maxLength={200} placeholder="Ex. Avenue des Martyrs, Bangui" /></label>
      <label className="block"><span className="label">Téléphone</span><input className="input" type="tel" inputMode="tel" value={f.telephone} onChange={(e) => set("telephone", e.target.value)} maxLength={30} /></label>
      <label className="block"><span className="label">Devise</span>
        <select className="input" value={f.devise} onChange={(e) => set("devise", e.target.value)}>{Object.entries(PRINT_CURRENCIES).map(([k, v]) => <option key={k} value={k}>{k} — {v.name}</option>)}</select>
      </label>
      <label className="block"><span className="label">Prix d&apos;une page noir et blanc</span><input className="input" inputMode="decimal" value={f.prix_nb} onChange={(e) => set("prix_nb", e.target.value.replace(/[^\d.]/g, ""))} placeholder="Ex. 50" /></label>
      <label className="block"><span className="label">Prix d&apos;une page couleur</span><input className="input" inputMode="decimal" value={f.prix_couleur} onChange={(e) => set("prix_couleur", e.target.value.replace(/[^\d.]/g, ""))} placeholder="Ex. 200" /></label>
      <div className="sm:col-span-2">
        <span className="label">Logo (facultatif)</span>
        <div className="flex items-center gap-3">
          {logo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={logo} alt="Aperçu du logo" className="h-12 w-12 rounded-xl object-cover" />}
          <button type="button" className="btn btn-ghost" onClick={() => file.current?.click()}>{logo ? "Changer le logo" : "Choisir un logo"}</button>
          {logo && <button type="button" className="text-sm text-slate-500 underline" onClick={() => setLogo(null)}>Retirer</button>}
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async (e) => { try { const x = e.target.files?.[0]; if (x) { setError(""); setLogo(await shrinkLogo(x)); } } catch (err) { setError(err instanceof Error ? err.message : "Logo refusé."); } e.target.value = ""; }} />
        </div>
      </div>
      <p className="text-xs text-slate-500 sm:col-span-2">Vous recevrez tout de suite un QR code : vos clients y envoient leurs fichiers et choisissent leurs options. Tout se modifie ensuite dans « Réglages ».</p>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button className="btn btn-primary" disabled={busy || f.name.trim().length < 2}>{busy ? "Création…" : "Créer mon imprimerie"}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Annuler</button>}
      </div>
    </form>
  );
}
