"use client";

import { useRef, useState } from "react";
import type { Rec, useAppData } from "@/components/runtime/useAppData";
import { PRINT_CURRENCIES, type PrintCurrency, type PrintSettings } from "@/lib/print/model";
import { shrinkLogo } from "./logo";

const inp = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900";
const lab = "mb-1 block text-sm font-medium text-slate-800";

/** Réglages de l'imprimerie : coordonnées, devise, tarifs par page, message d'accueil et logo (affichés sur la page du QR code). */
export function PrintSettingsForm({ settings, rec, data, notify }: { settings: PrintSettings; rec?: Rec; data: ReturnType<typeof useAppData>; notify: (k: "success" | "error" | "info", m: string) => void }) {
  const [f, setF] = useState({ adresse: settings.adresse, telephone: settings.telephone, devise: settings.devise as PrintCurrency, prix_nb: settings.prix_nb === null ? "" : String(settings.prix_nb), prix_couleur: settings.prix_couleur === null ? "" : String(settings.prix_couleur), message: settings.message });
  const [logo, setLogo] = useState<string | null>(settings.logo);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const money = (v: string) => (v.trim() === "" ? null : Number(v));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const nb = money(f.prix_nb);
    const co = money(f.prix_couleur);
    if ((nb !== null && !(nb >= 0)) || (co !== null && !(co >= 0))) return notify("error", "Les prix doivent être des nombres positifs.");
    setBusy(true);
    try {
      const payload = { adresse: f.adresse.trim(), telephone: f.telephone.trim(), devise: f.devise, prix_nb: nb, prix_couleur: co, message: f.message.trim(), logo };
      if (rec) await data.update(rec, payload);
      else await data.create("reglages", payload);
      notify("success", "Réglages enregistrés.");
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-600">Ces informations apparaissent sur la page que vos clients ouvrent en scannant le QR code.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block sm:col-span-2"><span className={lab}>Adresse</span><input className={inp} value={f.adresse} onChange={(e) => setF({ ...f, adresse: e.target.value })} maxLength={200} placeholder="Ex. Avenue des Martyrs, Bangui" /></label>
        <label className="block"><span className={lab}>Téléphone</span><input className={inp} type="tel" inputMode="tel" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} maxLength={30} /></label>
        <label className="block"><span className={lab}>Devise</span>
          <select className={inp} value={f.devise} onChange={(e) => setF({ ...f, devise: e.target.value as PrintCurrency })}>{Object.entries(PRINT_CURRENCIES).map(([k, v]) => <option key={k} value={k}>{k} — {v.name}</option>)}</select>
        </label>
        <label className="block"><span className={lab}>Prix d&apos;une page noir et blanc</span><input className={inp} inputMode="decimal" value={f.prix_nb} onChange={(e) => setF({ ...f, prix_nb: e.target.value.replace(/[^\d.]/g, "") })} placeholder="Ex. 50" /></label>
        <label className="block"><span className={lab}>Prix d&apos;une page couleur</span><input className={inp} inputMode="decimal" value={f.prix_couleur} onChange={(e) => setF({ ...f, prix_couleur: e.target.value.replace(/[^\d.]/g, "") })} placeholder="Ex. 200" /></label>
        <label className="block sm:col-span-2"><span className={lab}>Message d&apos;accueil (facultatif)</span><input className={inp} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} maxLength={300} placeholder="Ex. Ouvert de 8 h à 19 h, du lundi au samedi" /></label>
      </div>
      <div>
        <span className={lab}>Logo (facultatif)</span>
        <div className="flex items-center gap-3">
          {logo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={logo} alt="Aperçu du logo" className="h-12 w-12 rounded-xl object-cover" />}
          <button type="button" className="min-h-10 rounded-xl border border-slate-200 px-3.5 text-sm font-medium text-slate-800" onClick={() => file.current?.click()}>{logo ? "Changer le logo" : "Choisir un logo"}</button>
          {logo && <button type="button" className="text-sm text-slate-500 underline" onClick={() => setLogo(null)}>Retirer</button>}
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async (e) => { try { const x = e.target.files?.[0]; if (x) setLogo(await shrinkLogo(x)); } catch (err) { notify("error", err instanceof Error ? err.message : "Logo refusé."); } e.target.value = ""; }} />
        </div>
      </div>
      <p className="text-xs text-slate-500">Le prix conseillé d&apos;un travail = pages × copies × prix de la page. Vous pouvez toujours saisir le prix à la main : il n&apos;y a pas de paiement en ligne.</p>
      <button disabled={busy} className="min-h-10 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Enregistrement…" : "Enregistrer les réglages"}</button>
    </form>
  );
}
