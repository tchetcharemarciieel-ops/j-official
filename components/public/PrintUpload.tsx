"use client";

import { Camera, FileText, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { isImageFile, prepareImage } from "./image";
import { PRINT_EXTENSIONS, PRINT_MAX_BYTES, printMoney, type PrintCurrency } from "@/lib/print/model";

type Options = { couleur: readonly string[]; recto_verso: readonly string[]; format: readonly string[]; finition: readonly string[] };

const label = "mb-1 block text-sm font-medium text-slate-800";
const input = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-500";

function Choice({ name, value, options, onChange }: { name: string; value: string; options: readonly string[]; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={value === o} onClick={() => onChange(o)} className={`rounded-xl border px-3.5 py-2 text-sm font-medium ${value === o ? "border-transparent text-white" : "border-slate-300 bg-white text-slate-700"}`} style={value === o ? { background: "var(--print-primary)" } : undefined}>{o}</button>
      ))}
    </div>
  );
}

export type PrintShopInfo = { name: string; primary: string; options: Options; demo: boolean; adresse: string; telephone: string; devise: PrintCurrency; prix_nb: number | null; prix_couleur: number | null; message: string; logo: string | null };

/** Formulaire public de l'imprimerie : un fichier, quelques options, un n° de travail à la fin. */
export function PrintUpload({ slug, info }: { slug: string; info: PrintShopInfo }) {
  const { name, primary, options, demo } = info;
  const [f, setF] = useState({ client: "", telephone: "", copies: 1, couleur: options.couleur[0]!, recto_verso: options.recto_verso[0]!, format: options.format[0]!, finition: options.finition[0]!, note: "" });
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [phase, setPhase] = useState<"envoi" | "enregistrement">("envoi");
  const docRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    let x = input.files?.[0] ?? null;
    setError("");
    if (!x) return;
    try {
      if (isImageFile(x)) {
        setPreparing(true);
        x = await prepareImage(x);
      }
    } catch {
      setPreparing(false);
      input.value = "";
      setFile(null);
      return setError("Cette photo n'a pas pu être lue. Choisissez une photo JPEG ou PNG, ou un PDF.");
    }
    setPreparing(false);
    input.value = "";
    if (x.size > PRINT_MAX_BYTES) return (setFile(null), setError(`Fichier trop lourd (${Math.round(PRINT_MAX_BYTES / 1048576)} Mo au maximum).`));
    setFile(x);
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError("Choisissez le fichier à imprimer.");
    setError("");
    setProgress(0);
    setPhase("envoi");
    const body = new FormData();
    for (const [k, v] of Object.entries(f)) body.append(k, String(v));
    if (demo) body.append("apercu", "1");
    body.append("fichier", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/public/f/${slug}`);
    xhr.timeout = 90_000;
    xhr.ontimeout = () => { setProgress(null); setError("L'envoi prend trop de temps. Vérifiez votre réseau puis réessayez : votre fichier est conservé ici."); };
    xhr.upload.onprogress = (ev) => ev.lengthComputable && setProgress(Math.round((ev.loaded / ev.total) * 100));
    xhr.upload.onload = () => setPhase("enregistrement");
    xhr.onerror = () => { setProgress(null); setError("Connexion perdue. Vérifiez votre réseau et réessayez."); };
    xhr.onload = () => {
      let r: { token?: string; error?: string } = {};
      try { r = JSON.parse(xhr.responseText); } catch { /* réponse illisible */ }
      if (xhr.status === 200 && r.token) { window.location.href = `/f/${slug}/suivi/${r.token}?nouveau=1${demo ? "&apercu=1" : ""}`; return; }
      setProgress(null);
      setError(r.error ?? "Envoi impossible pour le moment. Réessayez.");
    };
    xhr.send(body);
  }

  const busy = progress !== null;
  return (
    <main className="mx-auto min-h-dvh max-w-lg bg-slate-50 px-4 pb-10 pt-6" style={{ ["--print-primary" as string]: primary }}>
      {demo && <p className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-sm text-amber-900">Mode test : seul vous, connecté, pouvez envoyer ici. Les travaux de test sont séparés de vos vrais travaux. Publiez le logiciel pour que vos clients puissent envoyer leurs fichiers.</p>}
      {info.logo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={info.logo} alt="" className="mx-auto mb-2 h-14 w-14 rounded-xl object-cover" />}
      <p className="text-center text-sm font-semibold uppercase tracking-wide" style={{ color: primary }}>🖨️ {name}</p>
      <h1 className="mt-1 text-center text-2xl font-bold text-slate-900">Envoyez votre fichier à imprimer</h1>
      <p className="mt-1 text-center text-sm text-slate-600">{info.message || "Sans WhatsApp, sans application, sans enregistrer de numéro."}</p>
      {(info.prix_nb !== null || info.prix_couleur !== null) && (
        <p className="mt-2 text-center text-xs text-slate-600">Tarif par page :{info.prix_nb !== null && <> noir et blanc {printMoney(info.prix_nb, info.devise)}</>}{info.prix_nb !== null && info.prix_couleur !== null && " · "}{info.prix_couleur !== null && <>couleur {printMoney(info.prix_couleur, info.devise)}</>}</p>
      )}
      {(info.adresse || info.telephone) && <p className="mt-1 text-center text-xs text-slate-500">{[info.adresse, info.telephone].filter(Boolean).join(" · ")}</p>}
      <form onSubmit={send} className="mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <span className={label}>1. Votre fichier</span>
          <input ref={photoRef} type="file" hidden accept="image/*" onChange={pick} disabled={busy} />
          <input ref={docRef} type="file" hidden accept={PRINT_EXTENSIONS.filter((x) => !["png", "jpg", "jpeg"].includes(x)).map((x) => `.${x}`).join(",")} onChange={pick} disabled={busy} />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => photoRef.current?.click()} disabled={busy || preparing} className="flex flex-col items-center gap-1 rounded-xl border-2 border-dashed border-slate-300 px-3 py-4 text-center hover:bg-slate-50 disabled:opacity-60">
              <Camera className="h-6 w-6 text-slate-500" aria-hidden /><span className="text-sm font-medium text-slate-900">Photo ou image</span><span className="text-xs text-slate-500">Galerie ou appareil photo</span>
            </button>
            <button type="button" onClick={() => docRef.current?.click()} disabled={busy || preparing} className="flex flex-col items-center gap-1 rounded-xl border-2 border-dashed border-slate-300 px-3 py-4 text-center hover:bg-slate-50 disabled:opacity-60">
              <FileText className="h-6 w-6 text-slate-500" aria-hidden /><span className="text-sm font-medium text-slate-900">Document</span><span className="text-xs text-slate-500">PDF, Word, Excel…</span>
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-700" aria-live="polite">
            {preparing ? "Préparation de la photo…" : file ? <><strong className="break-all">{file.name}</strong> · {file.size < 1048576 ? `${Math.max(1, Math.round(file.size / 1024))} Ko` : `${(file.size / 1048576).toFixed(1)} Mo`}</> : <span className="text-slate-500">Aucun fichier choisi ({Math.round(PRINT_MAX_BYTES / 1048576)} Mo au maximum)</span>}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className={label} htmlFor="pc">Votre nom</label><input id="pc" className={input} value={f.client} onChange={(e) => set("client", e.target.value)} maxLength={80} required autoComplete="name" disabled={busy} /></div>
          <div><label className={label} htmlFor="pt">Téléphone (facultatif)</label><input id="pt" className={input} type="tel" inputMode="tel" value={f.telephone} onChange={(e) => set("telephone", e.target.value)} maxLength={20} autoComplete="tel" disabled={busy} /></div>
        </div>
        <div>
          <span className={label}>2. Vos options</span>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-slate-700">Copies</span>
              <div className="flex items-center gap-2">
                <button type="button" aria-label="Moins" className="h-10 w-10 rounded-xl border border-slate-300 text-lg" onClick={() => set("copies", Math.max(1, f.copies - 1))} disabled={busy}>−</button>
                <input aria-label="Nombre de copies" className="h-10 w-16 rounded-xl border border-slate-300 text-center text-base" inputMode="numeric" value={f.copies} onChange={(e) => set("copies", Math.min(1000, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)))} disabled={busy} />
                <button type="button" aria-label="Plus" className="h-10 w-10 rounded-xl border border-slate-300 text-lg" onClick={() => set("copies", Math.min(1000, f.copies + 1))} disabled={busy}>+</button>
              </div>
            </div>
            <Choice name="Couleur" value={f.couleur} options={options.couleur} onChange={(v) => set("couleur", v)} />
            <Choice name="Impression" value={f.recto_verso} options={options.recto_verso} onChange={(v) => set("recto_verso", v)} />
            <Choice name="Format" value={f.format} options={options.format} onChange={(v) => set("format", v)} />
            <Choice name="Finition" value={f.finition} options={options.finition} onChange={(v) => set("finition", v)} />
          </div>
        </div>
        <div><label className={label} htmlFor="pn">Remarque (facultatif)</label><textarea id="pn" className={input} rows={2} maxLength={500} value={f.note} onChange={(e) => set("note", e.target.value)} placeholder="Ex. : pages 3 à 8 seulement" disabled={busy} /></div>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        <button type="submit" disabled={busy || preparing} className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold text-white disabled:opacity-70" style={{ background: primary }}>
          {busy ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden />{phase === "envoi" ? `Envoi… ${progress}%` : "Enregistrement… un instant"}</> : "Envoyer à l'imprimerie"}
        </button>
        {busy && <div className="h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden><div className="h-full" style={{ width: `${progress}%`, background: primary }} /></div>}
      </form>
      <p className="mt-4 text-center text-xs text-slate-500">Votre fichier n&apos;est vu que par l&apos;imprimerie. Il est supprimé quelques jours après le retrait de votre travail.</p>
    </main>
  );
}
