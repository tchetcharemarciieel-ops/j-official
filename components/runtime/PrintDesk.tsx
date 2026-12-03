"use client";

import QRCode from "qrcode";
import { Copy, ExternalLink, Printer } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Imprimerie : lien et QR code de réception des fichiers, à afficher au comptoir.
 * L'adresse publique est celle du logiciel publié (/apps/<adresse>) : sans publication, pas de QR code.
 */
export function PrintDesk({ mode }: { mode?: "demo" | "live" | "local" }) {
  const [url, setUrl] = useState<string | null>(null);
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const m = /^\/apps\/([a-z0-9-]+)/.exec(window.location.pathname);
    if (mode === "live" && m) setUrl(`${window.location.origin}/f/${m[1]}`);
  }, [mode]);
  useEffect(() => {
    if (!url) return;
    QRCode.toDataURL(url, { width: 320, margin: 1 }).then(setQr).catch(() => setQr(""));
  }, [url]);
  if (!url) {
    return <p className="no-print mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">Le QR code de réception des fichiers apparaît ici une fois votre logiciel publié.</p>;
  }
  return (
    <div className="no-print mb-4 flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4">
      {qr && /* eslint-disable-next-line @next/next/no-img-element */ <img src={qr} alt="QR code de réception des fichiers" className="h-28 w-28 rounded-lg border border-slate-100" />}
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-slate-900">Réception des fichiers par QR code</p>
        <p className="mt-0.5 text-sm text-slate-600">Collez ce QR code sur votre comptoir : le client envoie son fichier depuis son téléphone et choisit ses options, sans WhatsApp ni application.</p>
        <p className="mt-1 break-all text-xs text-slate-500">{url}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"><Copy className="h-3.5 w-3.5" aria-hidden />{copied ? "Copié" : "Copier le lien"}</button>
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"><ExternalLink className="h-3.5 w-3.5" aria-hidden />Ouvrir</a>
          {qr && <a href={qr} download="qr-reception-fichiers.png" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"><Printer className="h-3.5 w-3.5" aria-hidden />Télécharger le QR</a>}
        </div>
      </div>
    </div>
  );
}
