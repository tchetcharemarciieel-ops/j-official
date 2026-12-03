"use client";

import QRCode from "qrcode";
import { Copy, ExternalLink, Printer } from "lucide-react";
import { useEffect, useState } from "react";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * QR code de réception des fichiers, visible dès la création. Avant publication, le lien ouvre le mode test
 * (réservé au propriétaire connecté) ; une fois le logiciel publié, c'est le lien que vos clients utilisent.
 */
export function PrintQr({ slug, name, test }: { slug?: string; name: string; test: boolean }) {
  const [url, setUrl] = useState("");
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (slug) setUrl(`${window.location.origin}/f/${slug}${test ? "?apercu=1" : ""}`);
  }, [slug, test]);
  useEffect(() => {
    if (!url) return;
    QRCode.toDataURL(url, { width: 480, margin: 1 }).then(setQr).catch(() => setQr(""));
  }, [url]);

  function poster() {
    if (!qr) return;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!doctype html><meta charset="utf-8"><title>Affiche ${esc(name)}</title><style>body{font-family:system-ui,sans-serif;text-align:center;padding:40px}h1{font-size:34px;margin:0 0 6px}p{font-size:20px;color:#334155}img{width:380px;height:380px;margin:24px 0}small{color:#64748b;font-size:14px}</style><h1>${esc(name)}</h1><p>Scannez le QR code et envoyez votre fichier à imprimer</p><img src="${qr}" alt="QR code"><p>1. Scannez · 2. Choisissez vos options · 3. Suivez votre travail sur votre téléphone</p><small>${esc(url)}</small>`);
    w.document.close();
    setTimeout(() => w.print(), 300);
  }

  if (!url) return <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">QR code en préparation…</p>;
  return (
    <section aria-label="QR code de réception des fichiers" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        {qr && /* eslint-disable-next-line @next/next/no-img-element */ <img src={qr} alt="QR code de réception des fichiers" className="h-40 w-40 shrink-0 rounded-xl border border-slate-100" />}
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold text-slate-900">Votre QR code de réception</p>
          <p className="mt-0.5 text-sm text-slate-600">Affichez-le au comptoir : le client scanne, envoie son fichier, choisit ses options et suit son travail sur son téléphone.</p>
          {test ? (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Mode test : ce lien fonctionne avec votre compte connecté, pour essayer. Vos clients pourront l&apos;utiliser une fois le logiciel <strong>publié</strong>.</p>
          ) : (
            <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900">En ligne : vos clients peuvent envoyer leurs fichiers.</p>
          )}
          <p className="mt-2 break-all text-xs text-slate-500">{url}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"><Copy className="h-3.5 w-3.5" aria-hidden />{copied ? "Copié" : "Copier le lien"}</button>
            <a href={url} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"><ExternalLink className="h-3.5 w-3.5" aria-hidden />Essayer</a>
            {qr && <button type="button" onClick={poster} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"><Printer className="h-3.5 w-3.5" aria-hidden />Imprimer l&apos;affiche</button>}
          </div>
        </div>
      </div>
    </section>
  );
}
