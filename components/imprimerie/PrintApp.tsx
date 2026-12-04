"use client";

import { BarChart3, ChevronDown, Download, FileText, Loader2, MessageCircle, Phone, Plus, Printer, Search, Settings2, Users, Wallet, Package } from "lucide-react";
import { useMemo, useState } from "react";
import { useToast } from "@/components/Toaster";
import { EntityView } from "@/components/runtime/EntityView";
import { useAppData, type DataMode, type Rec } from "@/components/runtime/useAppData";
import { PRINT_OPTIONS, PRINT_PERIODS, PRINT_SETTINGS_ENTITY, PRINT_STATUSES, clientFromJob, findClient, newPrintReference, phoneKey, printClientStats, printJobsCsv, printMoney, printPeriodReport, printReport, printSettings, suggestPrice, type PrintPeriod } from "@/lib/print/model";
import type { AppSpec, Role } from "@/lib/spec";
import { PrintQr } from "./PrintQr";
import { PrintSettingsForm } from "./PrintSettingsForm";

type TabId = "travaux" | "clients" | "depenses" | "stock" | "rapports" | "reglages";
const TABS: [TabId, string, typeof Printer][] = [
  ["travaux", "Travaux", Printer],
  ["clients", "Clients", Users],
  ["depenses", "Dépenses", Wallet],
  ["stock", "Stock", Package],
  ["rapports", "Rapports", BarChart3],
  ["reglages", "Réglages", Settings2],
];
const NEXT: Record<string, [string, string]> = { Reçu: ["En impression", "Lancer l'impression"], "En impression": ["Prêt", "Marquer prêt"], Prêt: ["Retiré", "Marquer retiré"] };
const TONE: Record<string, string> = { Reçu: "bg-blue-50 text-blue-700", "En impression": "bg-amber-50 text-amber-800", Prêt: "bg-emerald-50 text-emerald-700", Retiré: "bg-slate-100 text-slate-600", Annulé: "bg-red-50 text-red-700" };
const ACTIVE = ["Reçu", "En impression", "Prêt"];

const chip = (on: boolean) => `inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium ${on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`;

/**
 * MiniSoft Imprimerie : QR code de réception, travaux par statut, clients, dépenses, stock, rapports et réglages.
 * Les données passent par les mêmes API sécurisées que les autres logiciels (rôles et permissions revérifiés par le serveur).
 */
export function PrintApp({ projectId, spec, mode, role, slug }: { projectId: string; spec: AppSpec; mode: DataMode; role: Role; slug?: string }) {
  const notify = useToast();
  const data = useAppData(projectId, mode, spec);
  const [tab, setTab] = useState<TabId>("travaux");
  const jobs = useMemo(() => data.records.impressions ?? [], [data.records.impressions]);
  const settingsRec = (data.records[PRINT_SETTINGS_ENTITY] ?? [])[0];
  const settings = useMemo(() => printSettings(settingsRec?.data), [settingsRec]);
  const entity = (k: string) => spec.entities.find((e) => e.key === k);
  const test = mode !== "live";

  if (mode === "local") return <p className="p-6 text-sm text-slate-600">MiniSoft Imprimerie demande un compte : créez votre imprimerie pour recevoir de vrais fichiers par QR code.</p>;

  return (
    <div className="bg-slate-50 pb-6">
      <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
        {settings.logo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={settings.logo} alt="" className="h-10 w-10 rounded-xl object-cover" /> : <span className="flex h-10 w-10 items-center justify-center rounded-xl text-lg" style={{ background: `${spec.theme.primary}22` }} aria-hidden>🖨️</span>}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold text-slate-900">{spec.name}</h1>
          <p className="truncate text-xs text-slate-500">{[settings.adresse, settings.telephone].filter(Boolean).join(" · ") || "Imprimerie et copy-shop"}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${test ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{test ? "Test" : "En ligne"}</span>
      </header>
      <nav aria-label="Sections" className="sticky top-0 z-10 flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined} className={chip(tab === id)}><Icon className="h-4 w-4" aria-hidden />{label}</button>
        ))}
      </nav>
      <div className="space-y-4 p-4">
        {data.error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{data.error}</p>}
        {data.loading && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Chargement…</p>}
        {tab === "travaux" && <Jobs projectId={projectId} mode={mode} jobs={jobs} data={data} settings={settings} slug={slug} name={spec.name} test={test} notify={notify} />}
        {tab === "clients" && <Clients jobs={jobs} data={data} spec={spec} role={role} projectId={projectId} mode={mode} settings={settings} notify={notify} />}
        {(tab === "depenses" || tab === "stock") && (() => {
          const e = entity(tab === "stock" ? "produits" : tab);
          return e ? <EntityView key={e.key} spec={spec} entity={e} role={role} data={data} notify={notify} projectId={projectId} mode={mode} /> : <p className="text-sm text-slate-600">Cette section n&apos;existe pas dans ce logiciel.</p>;
        })()}
        {tab === "rapports" && <Reports jobs={jobs} expenses={data.records.depenses ?? []} settings={settings} />}
        {tab === "reglages" && <PrintSettingsForm settings={settings} rec={settingsRec} data={data} notify={notify} />}
      </div>
    </div>
  );
}

type Data = ReturnType<typeof useAppData>;

/** Enregistre le client d'un travail s'il n'est pas encore dans la liste (téléphone ou nom) ; complète son numéro si besoin. */
async function saveClient(data: Data, job: { client?: unknown; telephone?: unknown }) {
  const fiche = clientFromJob(job);
  if (!fiche) return;
  const list = data.records.clients ?? [];
  const known = findClient(list, job.client, job.telephone);
  try {
    if (!known) await data.create("clients", fiche);
    else if (job.telephone && !known.data.telephone) await data.update(known, { telephone: job.telephone });
  } catch {
    /* la fiche client est un plus : le travail est déjà enregistré */
  }
}

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-3"><p className="text-xs text-slate-500">{label}</p><p className={`mt-0.5 text-2xl font-bold ${tone ?? "text-slate-900"}`}>{value}</p></div>;
}

function Jobs({ projectId, mode, jobs, data, settings, slug, name, test, notify }: { projectId: string; mode: DataMode; jobs: Rec[]; data: Data; settings: ReturnType<typeof printSettings>; slug?: string; name: string; test: boolean; notify: (k: "success" | "error" | "info", m: string) => void }) {
  const [filter, setFilter] = useState<string>("actifs");
  const [adding, setAdding] = useState(false);
  const rep = useMemo(() => printReport(jobs.map((j) => ({ id: j.id, data: j.data, created_at: j.created_at, updated_at: j.updated_at })), []), [jobs]);
  const shown = jobs.filter((j) => (filter === "actifs" ? ACTIVE.includes(String(j.data.statut ?? "Reçu")) : filter === "tous" ? true : j.data.statut === filter));
  return (
    <>
      <PrintQr slug={slug} name={name} test={test} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Reçus à traiter" value={rep.byStatus["Reçu"] ?? 0} tone="text-blue-700" />
        <Stat label="En impression" value={rep.byStatus["En impression"] ?? 0} tone="text-amber-700" />
        <Stat label="Prêts à retirer" value={rep.byStatus["Prêt"] ?? 0} tone="text-emerald-700" />
        <Stat label="Reçus aujourd'hui" value={rep.today} />
      </div>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">Travaux d&apos;impression</h2>
        <button type="button" onClick={() => setAdding((v) => !v)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-sm font-semibold text-white hover:bg-emerald-700"><Plus className="h-4 w-4" aria-hidden />Au comptoir</button>
      </div>
      {adding && <CounterForm data={data} settings={settings} onDone={() => setAdding(false)} notify={notify} />}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Filtrer les travaux">
        <button type="button" className={chip(filter === "actifs")} onClick={() => setFilter("actifs")}>À traiter ({ACTIVE.reduce((a, s) => a + (rep.byStatus[s] ?? 0), 0)})</button>
        {PRINT_STATUSES.map((s) => <button key={s} type="button" className={chip(filter === s)} onClick={() => setFilter(s)}>{s} ({rep.byStatus[s] ?? 0})</button>)}
        <button type="button" className={chip(filter === "tous")} onClick={() => setFilter("tous")}>Tous ({jobs.length})</button>
      </div>
      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <Printer className="mx-auto h-8 w-8 text-slate-400" aria-hidden />
          <p className="mt-2 font-medium text-slate-900">Aucun travail ici pour l&apos;instant</p>
          <p className="mt-1 text-sm text-slate-600">Scannez le QR code avec un téléphone et envoyez un fichier pour voir comment il arrive, ou ajoutez un travail « Au comptoir ».</p>
        </div>
      ) : (
        <ul className="space-y-3">{shown.map((j) => <li key={j.id}><JobCard job={j} projectId={projectId} mode={mode} data={data} settings={settings} notify={notify} /></li>)}</ul>
      )}
    </>
  );
}

function CounterForm({ data, settings, onDone, notify }: { data: Data; settings: ReturnType<typeof printSettings>; onDone: () => void; notify: (k: "success" | "error" | "info", m: string) => void }) {
  const [f, setF] = useState({ client: "", telephone: "", copies: "1", pages: "", couleur: "Noir et blanc" });
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const copies = Math.max(1, Math.round(Number(f.copies) || 1));
      const pages = f.pages ? Math.max(1, Math.round(Number(f.pages))) : undefined;
      const base = { client: f.client.trim(), telephone: f.telephone.trim() || undefined, copies, pages, couleur: f.couleur, recto_verso: "Recto seul", format: "A4", finition: "Aucune", statut: "Reçu", origine: "Comptoir", reference: newPrintReference() };
      const prix = suggestPrice({ pages, copies, couleur: f.couleur }, settings);
      await data.create("impressions", Object.fromEntries(Object.entries({ ...base, prix: prix ?? undefined }).filter(([, v]) => v !== undefined)));
      await saveClient(data, { client: base.client, telephone: base.telephone });
      notify("success", "Travail ajouté et client enregistré.");
      onDone();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Ajout impossible.");
    } finally {
      setBusy(false);
    }
  }
  const inp = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base";
  return (
    <form onSubmit={save} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
      <label className="block"><span className="mb-1 block text-sm font-medium text-slate-800">Client *</span><input className={inp} value={f.client} onChange={(e) => setF({ ...f, client: e.target.value })} required minLength={2} maxLength={80} autoFocus /></label>
      <label className="block"><span className="mb-1 block text-sm font-medium text-slate-800">Téléphone</span><input className={inp} type="tel" inputMode="tel" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} maxLength={20} /></label>
      <label className="block"><span className="mb-1 block text-sm font-medium text-slate-800">Copies</span><input className={inp} inputMode="numeric" value={f.copies} onChange={(e) => setF({ ...f, copies: e.target.value.replace(/\D/g, "") })} /></label>
      <label className="block"><span className="mb-1 block text-sm font-medium text-slate-800">Pages par copie</span><input className={inp} inputMode="numeric" value={f.pages} onChange={(e) => setF({ ...f, pages: e.target.value.replace(/\D/g, "") })} placeholder="Pour calculer le prix" /></label>
      <div className="sm:col-span-2" role="radiogroup" aria-label="Couleur">
        {PRINT_OPTIONS.couleur.map((o) => <button key={o} type="button" role="radio" aria-checked={f.couleur === o} onClick={() => setF({ ...f, couleur: o })} className={`mr-2 ${chip(f.couleur === o)}`}>{o}</button>)}
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <button disabled={busy || f.client.trim().length < 2} className="min-h-10 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Ajout…" : "Ajouter le travail"}</button>
        <button type="button" onClick={onDone} className="min-h-10 rounded-xl border border-slate-200 px-4 text-sm text-slate-700">Annuler</button>
      </div>
    </form>
  );
}

function JobCard({ job, projectId, mode, data, settings, notify }: { job: Rec; projectId: string; mode: DataMode; data: Data; settings: ReturnType<typeof printSettings>; notify: (k: "success" | "error" | "info", m: string) => void }) {
  const d = job.data as Record<string, unknown>;
  const statut = String(d.statut ?? "Reçu");
  const [busy, setBusy] = useState(false);
  const [pages, setPages] = useState(d.pages === undefined || d.pages === null ? "" : String(d.pages));
  const [prix, setPrix] = useState(typeof d.prix === "number" ? String(d.prix) : "");
  async function patch(changes: Record<string, unknown>, ok?: string) {
    setBusy(true);
    try {
      await data.update(job, changes);
      if (ok) notify("success", ok);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Modification impossible.");
    } finally {
      setBusy(false);
    }
  }
  const next = NEXT[statut];
  const hasFile = typeof d.fichier_chemin === "string";
  const options = [d.copies ? `${d.copies} copie${Number(d.copies) > 1 ? "s" : ""}` : "", d.couleur, d.recto_verso, d.format, d.finition && d.finition !== "Aucune" ? d.finition : ""].filter(Boolean).join(" · ");
  const tel = typeof d.telephone === "string" ? d.telephone : "";
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold tracking-wide text-slate-900">{String(d.reference ?? "—")}</p>
          <p className="truncate text-base font-semibold text-slate-900">{String(d.client ?? "Client")}</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${TONE[statut] ?? "bg-slate-100 text-slate-700"}`}>{statut}</span>
      </div>
      <p className="mt-1 text-sm text-slate-700">{options}</p>
      {typeof d.note === "string" && d.note && <p className="mt-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700">« {d.note} »</p>}
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
        {typeof d.fichier_nom === "string" && d.fichier_nom && <span className="inline-flex items-center gap-1"><FileText className="h-3.5 w-3.5" aria-hidden />{d.fichier_nom}</span>}
        {tel && <a href={`tel:${tel}`} className="inline-flex items-center gap-1 text-slate-700 underline"><Phone className="h-3.5 w-3.5" aria-hidden />{tel}</a>}
        <span>{typeof d.origine === "string" ? d.origine : "Comptoir"}</span>
      </p>
      {typeof d.fichier_supprime === "boolean" && d.fichier_supprime && <p className="mt-1 text-xs text-slate-500">Fichier supprimé après le retrait du travail.</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="block"><span className="mb-0.5 block text-xs text-slate-500">Pages par copie</span>
          <input className="w-full rounded-xl border border-slate-300 px-3 py-2 text-base" inputMode="numeric" value={pages} onChange={(e) => setPages(e.target.value.replace(/\D/g, ""))} onBlur={() => {
            const p = pages ? Number(pages) : null;
            if (p === (typeof d.pages === "number" ? d.pages : null)) return;
            const s = p ? suggestPrice({ pages: p, copies: d.copies, couleur: d.couleur }, settings) : null;
            const changes: Record<string, unknown> = { pages: p };
            if (s !== null && (prix === "" || Number(prix) === 0)) { changes.prix = s; setPrix(String(s)); }
            void patch(changes);
          }} />
        </label>
        <label className="block"><span className="mb-0.5 block text-xs text-slate-500">Prix ({printMoney(0, settings.devise).replace(/[\d\s,.]+/, "").trim()})</span>
          <input className="w-full rounded-xl border border-slate-300 px-3 py-2 text-base" inputMode="decimal" value={prix} onChange={(e) => setPrix(e.target.value.replace(/[^\d.]/g, ""))} onBlur={() => {
            const v = prix === "" ? null : Number(prix);
            if (v === (typeof d.prix === "number" ? d.prix : null) || (v !== null && !Number.isFinite(v))) return;
            void patch({ prix: v });
          }} />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {hasFile && <a href={`/api/apps/${projectId}/impressions/${job.id}/fichier?mode=${mode}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50"><Download className="h-4 w-4" aria-hidden />Télécharger le fichier</a>}
        {next && <button type="button" disabled={busy} onClick={() => void patch({ statut: next[0] })} className="min-h-10 rounded-xl bg-emerald-600 px-3.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">{next[1]}</button>}
        {(statut === "Reçu" || statut === "En impression" || statut === "Prêt") && <button type="button" disabled={busy} onClick={() => { if (window.confirm("Annuler ce travail ?")) void patch({ statut: "Annulé" }); }} className="min-h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-60">Annuler</button>}
        {(statut === "Retiré" || statut === "Annulé") && <button type="button" disabled={busy} onClick={() => void patch({ statut: "Reçu" })} className="min-h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-60">Rouvrir</button>}
      </div>
    </article>
  );
}

function Clients({ jobs, data, spec, role, projectId, mode, settings, notify }: { jobs: Rec[]; data: Data; spec: AppSpec; role: Role; projectId: string; mode: DataMode; settings: ReturnType<typeof printSettings>; notify: (k: "success" | "error" | "info", m: string) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [manage, setManage] = useState(false);
  const [busy, setBusy] = useState(false);
  const clients = useMemo(() => data.records.clients ?? [], [data.records.clients]);
  const stats = useMemo(() => printClientStats(jobs.map((j) => ({ id: j.id, data: j.data, created_at: j.created_at, updated_at: j.updated_at })), clients), [jobs, clients]);
  const missing = stats.filter((s) => !s.recordId);
  const entity = spec.entities.find((e) => e.key === "clients");
  const needle = q.trim().toLowerCase();
  const shown = stats.filter((s) => !needle || s.nom.toLowerCase().includes(needle) || phoneKey(s.telephone).includes(phoneKey(needle) || "§"));
  const m = (n: number) => printMoney(n, settings.devise);
  async function registerAll() {
    setBusy(true);
    try {
      for (const s of missing) await saveClient(data, { client: s.nom, telephone: s.telephone });
      notify("success", `${missing.length} client${missing.length > 1 ? "s" : ""} enregistré${missing.length > 1 ? "s" : ""}.`);
    } finally {
      setBusy(false);
    }
  }
  const wa = (tel: string) => `https://wa.me/${tel.replace(/\D/g, "")}`;
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Clients" value={stats.length} />
        <Stat label="Fidèles (2+)" value={stats.filter((s) => s.count >= 2).length} tone="text-emerald-700" />
        <Stat label="À retirer" value={stats.filter((s) => s.toCollect > 0).length} tone="text-amber-700" />
      </div>
      <p className="text-sm text-slate-600">Chaque commande, reçue par QR code ou ajoutée au comptoir, enregistre son client ici. Un client est reconnu par son téléphone ou son nom.</p>
      {missing.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-sm text-amber-900">{missing.length} client{missing.length > 1 ? "s" : ""} de vos travaux ne sont pas encore dans la liste.</p>
          <button type="button" disabled={busy} onClick={() => void registerAll()} className="min-h-10 rounded-xl bg-amber-600 px-3.5 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Enregistrement…" : "Les enregistrer"}</button>
        </div>
      )}
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un client ou un numéro…" aria-label="Rechercher un client" className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-base" />
      </label>
      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-400" aria-hidden />
          <p className="mt-2 font-medium text-slate-900">{stats.length ? "Aucun client ne correspond" : "Aucun client pour l'instant"}</p>
          <p className="mt-1 text-sm text-slate-600">{stats.length ? "Essayez un autre nom ou numéro." : "Dès qu'un client envoie un fichier ou qu'un travail est ajouté au comptoir, il apparaît ici."}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {shown.map((s) => {
            const isOpen = open === s.key;
            return (
              <li key={s.key} className="rounded-2xl border border-slate-200 bg-white">
                <button type="button" onClick={() => setOpen(isOpen ? null : s.key)} aria-expanded={isOpen} className="flex w-full items-center gap-3 p-3 text-left">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800" aria-hidden>{s.nom.trim().slice(0, 1).toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold text-slate-900">{s.nom}{!s.recordId && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">Non enregistré</span>}</span>
                    <span className="block truncate text-xs text-slate-500">{s.telephone || "Pas de téléphone"} · {s.count > 1 ? `${s.count} travaux` : "1 travail"}{s.spent > 0 ? ` · ${m(s.spent)} payés` : ""}</span>
                  </span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                </button>
                {isOpen && (
                  <div className="space-y-2 border-t border-slate-100 p-3">
                    <div className="flex flex-wrap gap-2">
                      {s.telephone && <a href={`tel:${s.telephone}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-sm font-medium text-slate-800"><Phone className="h-4 w-4" aria-hidden />Appeler</a>}
                      {s.telephone && <a href={wa(s.telephone)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-sm font-medium text-slate-800"><MessageCircle className="h-4 w-4" aria-hidden />WhatsApp</a>}
                      {s.toCollect > 0 && <span className="inline-flex min-h-10 items-center rounded-xl bg-amber-50 px-3 text-sm font-medium text-amber-800">À encaisser : {m(s.toCollect)}</span>}
                    </div>
                    <ul className="divide-y divide-slate-100 text-sm">
                      {s.jobs.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 10).map((j) => (
                        <li key={j.id} className="flex items-center justify-between gap-2 py-1.5">
                          <span className="min-w-0 truncate text-slate-700"><span className="font-semibold text-slate-900">{String(j.data.reference ?? "—")}</span> · {new Date(j.created_at).toLocaleDateString("fr-FR")}</span>
                          <span className="flex shrink-0 items-center gap-2"><span className="text-slate-600">{typeof j.data.prix === "number" ? m(j.data.prix) : "Prix à fixer"}</span><span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TONE[String(j.data.statut ?? "Reçu")] ?? ""}`}>{String(j.data.statut ?? "Reçu")}</span></span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {entity && (
        <>
          <button type="button" onClick={() => setManage((v) => !v)} aria-expanded={manage} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800">{manage ? "Masquer les fiches" : "Modifier, ajouter ou exporter les fiches clients"}</button>
          {manage && <EntityView key={entity.key} spec={spec} entity={entity} role={role} data={data} notify={notify} projectId={projectId} mode={mode} />}
        </>
      )}
    </>
  );
}

function Bars({ title, items, total, tone = "bg-emerald-500" }: { title: string; items: [string, number][]; total: number; tone?: string }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {items.length === 0 ? <p className="mt-2 text-sm text-slate-500">Rien sur cette période.</p> : (
        <ul className="mt-2 space-y-2">
          {items.map(([k, n]) => (
            <li key={k} className="text-sm">
              <div className="flex justify-between text-slate-700"><span>{k}</span><span className="font-semibold text-slate-900">{n} · {total ? Math.round((n / total) * 100) : 0} %</span></div>
              <div className="mt-1 h-2 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${tone}`} style={{ width: `${total ? Math.max(4, (n / total) * 100) : 0}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Reports({ jobs, expenses, settings }: { jobs: Rec[]; expenses: Rec[]; settings: ReturnType<typeof printSettings> }) {
  const [period, setPeriod] = useState<PrintPeriod>("week");
  const [metric, setMetric] = useState<"revenue" | "jobs">("revenue");
  const plain = useMemo(() => jobs.map((j) => ({ id: j.id, data: j.data, created_at: j.created_at, updated_at: j.updated_at })), [jobs]);
  const r = useMemo(() => printPeriodReport(plain, expenses, period), [plain, expenses, period]);
  const all = useMemo(() => printReport(plain, expenses), [plain, expenses]);
  const m = (n: number) => printMoney(n, settings.devise);
  const val = (d: { jobs: number; revenue: number }) => (metric === "revenue" ? d.revenue : d.jobs);
  const max = Math.max(1, ...r.days.map(val));
  const active = r.jobs.filter((j) => j.data.statut !== "Annulé").length;
  function exportCsv() {
    const url = URL.createObjectURL(new Blob([printJobsCsv(r.jobs)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `travaux-impression-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Période du rapport">
        {(Object.keys(PRINT_PERIODS) as PrintPeriod[]).map((p) => <button key={p} type="button" className={chip(period === p)} onClick={() => setPeriod(p)}>{PRINT_PERIODS[p]}</button>)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Recettes (prêts et retirés)" value={m(r.revenue)} tone="text-emerald-700" />
        <Stat label="Dépenses" value={m(r.spent)} tone="text-red-700" />
        <Stat label="Résultat" value={m(r.result)} tone={r.result >= 0 ? "text-slate-900" : "text-red-700"} />
        <Stat label="Prêts, à encaisser" value={m(r.toCollect)} tone="text-amber-700" />
        <Stat label="Travaux" value={`${active}`} />
        <Stat label="Panier moyen" value={m(r.average)} />
        <Stat label="Pages imprimées" value={r.pages.toLocaleString("fr-FR")} />
        <Stat label="En attente de prix" value={r.unpriced} tone={r.unpriced ? "text-amber-700" : undefined} />
      </div>
      {r.unpriced > 0 && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{r.unpriced > 1 ? `${r.unpriced} travaux` : "1 travail"} prêt{r.unpriced > 1 ? "s" : ""} ou retiré{r.unpriced > 1 ? "s" : ""} sans prix : les recettes sont sous-estimées. Renseignez le prix dans l&apos;onglet Travaux.</p>}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">{metric === "revenue" ? "Recettes par jour" : "Travaux reçus par jour"}</h3>
          <div className="flex gap-1" role="group" aria-label="Donnée du graphique">
            <button type="button" className={`rounded-full px-3 py-1 text-xs font-medium ${metric === "revenue" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`} onClick={() => setMetric("revenue")}>Recettes</button>
            <button type="button" className={`rounded-full px-3 py-1 text-xs font-medium ${metric === "jobs" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`} onClick={() => setMetric("jobs")}>Travaux</button>
          </div>
        </div>
        <div className="mt-3 flex h-36 items-end gap-1.5" role="img" aria-label="Évolution par jour">
          {r.days.map((d) => (
            <div key={d.day} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
              {r.days.length <= 14 && <span className="max-w-full truncate text-[10px] text-slate-600">{val(d) ? (metric === "revenue" ? Math.round(val(d)).toLocaleString("fr-FR") : val(d)) : ""}</span>}
              <div className="w-full rounded-t-md bg-emerald-500" style={{ height: `${val(d) ? Math.max(6, (val(d) / max) * 84) : 3}px`, opacity: val(d) ? 1 : 0.3 }} />
              <span className="text-[10px] text-slate-500">{r.days.length > 14 ? (Number(d.day.slice(8)) % 5 === 0 ? d.day.slice(8) : "") : `${d.day.slice(8)}/${d.day.slice(5, 7)}`}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">Meilleurs clients</h3>
        {r.topClients.length === 0 ? <p className="mt-2 text-sm text-slate-500">Aucun client sur cette période.</p> : (
          <ol className="mt-2 divide-y divide-slate-100">
            {r.topClients.map((c, i) => <li key={c.nom + i} className="flex items-center justify-between gap-2 py-2 text-sm"><span className="min-w-0 truncate text-slate-800"><span className="mr-2 font-bold text-emerald-700">{i + 1}</span>{c.nom}</span><span className="shrink-0 text-slate-600">{c.jobs > 1 ? `${c.jobs} travaux` : "1 travail"} · <span className="font-semibold text-slate-900">{m(c.spent)}</span></span></li>)}
          </ol>
        )}
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        <Bars title="Noir et blanc ou couleur" items={r.colors} total={active} />
        <Bars title="Recto ou recto-verso" items={r.sides} total={active} tone="bg-sky-500" />
        <Bars title="Formats" items={r.formats} total={active} tone="bg-violet-500" />
        <Bars title="Finitions demandées" items={r.finishes} total={active} tone="bg-amber-500" />
        <Bars title="Origine des travaux" items={r.origins} total={r.total} tone="bg-slate-500" />
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">Dépenses par catégorie</h3>
        {r.expenseByCategory.length === 0 ? <p className="mt-2 text-sm text-slate-500">Aucune dépense sur cette période.</p> : (
          <ul className="mt-2 divide-y divide-slate-100">{r.expenseByCategory.map(([k, v]) => <li key={k} className="flex justify-between py-2 text-sm"><span className="text-slate-700">{k}</span><span className="font-semibold text-red-700">{m(v)}</span></li>)}</ul>
        )}
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">Travaux par statut (tous)</h3>
        <ul className="mt-2 divide-y divide-slate-100">
          {PRINT_STATUSES.map((s) => <li key={s} className="flex items-center justify-between py-2 text-sm"><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE[s]}`}>{s}</span><span className="font-semibold text-slate-900">{all.byStatus[s] ?? 0}</span></li>)}
        </ul>
        <p className="mt-2 text-xs text-slate-500">Les recettes comptent le prix saisi sur chaque travail prêt ou retiré.</p>
      </section>
      <button type="button" onClick={exportCsv} disabled={r.jobs.length === 0} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 disabled:opacity-50"><Download className="h-4 w-4" aria-hidden />Exporter les travaux ({PRINT_PERIODS[period].toLowerCase()}) en CSV</button>
    </>
  );
}
