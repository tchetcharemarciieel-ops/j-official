"use client";

import { Building2, LayoutDashboard, Map as MapIcon, Menu, MessageSquare, Pencil, Search, Settings2, Table2, TriangleAlert, Users, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { can } from "@/lib/permissions";
import { api } from "@/lib/fetcher";
import { executePlan, planWithRules } from "@/lib/query";
import { ROLE_LABELS, type AppSpec, type Role } from "@/lib/spec";
import type { Row } from "@/lib/stats";
import { useToast } from "@/components/Toaster";
import { PrintApp } from "@/components/imprimerie/PrintApp";
import { useAppData, type DataMode, type Rec } from "./useAppData";
import { EntityView } from "./EntityView";
import { usePrefs } from "./usePrefs";
import { WorkspaceView } from "./workspace/WorkspaceView";
import { NotificationBell } from "@/components/espace/NotificationBell";
import { effectiveWorkspace } from "@/lib/workspace";
import { globalSearch } from "@/lib/dashboard-stats";
import { groupEntities } from "@/lib/ui-profile";
import { Dashboard2D } from "./Dashboard2D";
import { SlidingNotch, SlidingPill, useSlidingIndicator } from "@/components/ui/SlidingIndicator";
import { ShopApp } from "@/components/shop/ShopApp";
import { moduleForEntity } from "@/lib/zone-map";
import { StationPanel } from "./workspace/StationPanel";
import { useVenue } from "./venue/useVenue";
import { useGarage } from "./garage/useGarage";
import { garageLive, moduleCount, venueLive } from "@/lib/live-dashboard";
import { TransportApp } from "@/components/transport/TransportApp";
import { EcoleApp } from "@/components/ecole/EcoleApp";
import { BureauApp } from "@/components/bureau/BureauApp";

type Answer = { answer: string; facts: string[]; period: string; basis: string; missing: string[]; mode: string; engine: string };

/**
 * Moteur d'exécution : interprète une AppSpec avec des composants validés.
 * Toutes les actions passent par l'API, qui revérifie le rôle à chaque requête.
 */
export function AppRuntime(props: { projectId: string; spec: AppSpec; mode: DataMode; role: Role; perms?: string[] | null; compact?: boolean; slug?: string }) {
  // MiniSoft Shop : module complet (caisse, stock, boutique en ligne…) à la place de l'interface générée.
  if (props.spec.module === "shop") {
    if (props.mode === "local") return <p className="p-6 text-sm text-slate-600">MiniSoft Shop demande un compte : créez votre boutique pour l&apos;essayer avec vos propres produits.</p>;
    return <ShopApp projectId={props.projectId} mode={props.mode} />;
  }
  if (props.spec.module === "transport") {
    if (props.mode === "local") return <p className="p-6 text-sm text-slate-600">MiniSoft Transport demande un compte : créez votre espace pour l'essayer avec vos propres données.</p>;
    return <TransportApp projectId={props.projectId} mode={props.mode} />;
  }
  if (props.spec.module === "ecole") {
    if (props.mode === "local") return <p className="p-6 text-sm text-slate-600">MiniSoft École demande un compte : créez votre établissement pour l&apos;essayer avec vos propres données.</p>;
    return <EcoleApp projectId={props.projectId} mode={props.mode} />;
  }
  if (props.spec.module === "bureau") {
    if (props.mode === "local") return <p className="p-6 text-sm text-slate-600">MiniSoft Bureau demande un compte : créez votre espace pour l&apos;essayer avec vos propres données.</p>;
    return <BureauApp projectId={props.projectId} mode={props.mode} />;
  }
  if (props.spec.module === "imprimerie") return <PrintApp projectId={props.projectId} spec={props.spec} mode={props.mode} role={props.role} slug={props.slug} />;
  return <GeneratedRuntime {...props} />;
}

function GeneratedRuntime({ projectId, spec, mode, role, perms = null, compact = false }: { projectId: string; spec: AppSpec; mode: DataMode; role: Role; perms?: string[] | null; compact?: boolean }) {
  const data = useAppData(projectId, mode, spec);
  const notify = useToast();
  // Poste sans « Interface classique » : seules les fonctions de son poste (espace de travail) sont proposées.
  const dataAllowed = perms === null || perms.includes("donnees");
  const entities = dataAllowed ? spec.entities.filter((e) => can(e, role, "read")) : [];
  const [page, setPage] = useState<string>(dataAllowed ? "__dashboard" : "__workspace");
  const [openRecord, setOpenRecord] = useState<string | undefined>();
  const [menuOpen, setMenuOpen] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const current = entities.find((e) => e.key === page);
  const ws = useMemo(() => effectiveWorkspace(spec), [spec]);
  const { prefs, loaded, save } = usePrefs(projectId, mode);
  // Restaurant, hôtel, garage : UNE source de données pour le plan (3D et 2D) et le tableau de bord.
  const venueKind = ws.enabled && (ws.layout === "restaurant" || ws.layout === "hotel") ? ws.layout : null;
  const garageOn = ws.enabled && ws.layout === "garage";
  const venue = useVenue(projectId, mode, role, venueKind);
  const garage = useGarage(projectId, mode, role, garageOn);
  const live = useMemo(() => (venueKind && venue.state ? venueLive(venueKind, venue.state.data) : garageOn && garage.state ? garageLive(garage.state.data) : null), [venueKind, garageOn, venue.state, garage.state]);
  const liveLoading = Boolean((venueKind && venue.loading) || (garageOn && garage.loading));

  // Vue d'ouverture : l'espace de travail, sauf si l'utilisateur a choisi l'interface classique.
  const initial = useRef(false);
  useEffect(() => {
    if (!loaded || initial.current) return;
    initial.current = true;
    // Interface 2D par défaut ; l'ancien plan n'ouvre que pour ceux qui l'avaient choisi, ou si leur poste n'a pas d'autre écran.
    if (ws.enabled && (prefs.view === "workspace" || !dataAllowed)) setPage("__workspace");
  }, [loaded, prefs.view, ws.enabled, dataAllowed]);

  const go = (target: string, recordId?: string) => {
    if (!(target === newKey)) setNewKey(null);
    if (target === "__dashboard" && !dataAllowed) {
      notify("error", "Le tableau de bord général ne fait pas partie de votre poste.");
      return;
    }
    if (target === "__workspace" || target === "__dashboard") {
      setPage(target);
      if (ws.enabled) save({ view: target === "__workspace" ? "workspace" : "classic" });
    } else if (entities.some((e) => e.key === target)) setPage(target);
    else notify("error", "Votre rôle ne permet pas d'ouvrir ce module.");
    setOpenRecord(recordId);
    setMenuOpen(false);
  };

  // Restaurant, hôtel, garage : un module touché dans le plan ou sur le tableau de bord ouvre la zone détaillée
  // (écran cuisine, ingrédients et stock, chambres…) et non un simple tableau de données. Le menu garde l'accès classique.
  const zoneLayout = ws.enabled && (ws.layout === "restaurant" || ws.layout === "hotel" || ws.layout === "garage") ? ws.layout : null;
  // Autres métiers (salon, boutique, école, transport…) : un poste touché dans le plan ouvre un écran détaillé de zone.
  const [panel, setPanel] = useState<string | null>(null);
  const goPlan = (target: string, recordId?: string) => {
    if (!zoneLayout && ws.enabled && !recordId && entities.some((x) => x.key === target)) return setPanel(target);
    goSmart(target, recordId);
  };
  // Menu : « Commandes », « Ventes », « Employés »… ouvrent le vrai module du plan (mêmes données), pas un tableau à part.
  const goModule = (e: { key: string; label?: string; labelPlural?: string }) => {
    if (!zoneLayout) return go(e.key);
    const t = moduleForEntity(zoneLayout, e);
    setWsCommand({ kind: "zone", zone: t.zone, option: t.option, n: Date.now() });
    go("__workspace");
  };
  const goSmart = (target: string, recordId?: string) => {
    const e = entities.find((x) => x.key === target);
    if (zoneLayout && e && !recordId) {
      { const t = moduleForEntity(zoneLayout, e); setWsCommand({ kind: "zone", zone: t.zone, option: t.option, n: Date.now() }); }
      go("__workspace");
      return;
    }
    go(target, recordId);
  };

  const rowsFor = (key: string): Row[] => (data.records[key] ?? []).map((r) => ({ id: r.id, data: r.data, created_at: r.created_at }));
  const style = useMemo(() => ({ "--app-primary": spec.theme.primary, "--app-accent": spec.theme.accent }) as React.CSSProperties, [spec.theme]);

  // Propriétaire ou administrateur d'un logiciel publié ou en aperçu (pas dans la démo locale ni dans l'aperçu intégré) : accès réels à la gestion.
  const manage = !compact && mode !== "local" && (role === "owner" || role === "admin");
  const { ref: navRef, box: navBox, animate: navAnimate } = useSlidingIndicator<HTMLElement>(page);
  const nav = (
    <nav ref={navRef} aria-label={`Menu de ${spec.name}`} className="relative space-y-1">
      <SlidingPill box={navBox} animate={navAnimate} className="rounded-xl shadow-sm" style={{ background: "var(--app-primary)" }} />
      {ws.enabled && <NavItem id="__workspace" active={page === "__workspace"} onClick={() => go("__workspace")} icon={Building2} label="Espace de travail" />}
      {dataAllowed && <NavItem id="__dashboard" active={page === "__dashboard"} onClick={() => go("__dashboard")} icon={LayoutDashboard} label="Tableau de bord" />}
      {groupEntities(spec, entities).map((g, gi) => (
        <div key={g.title || gi} className={g.title ? "pt-2" : ""}>
          {g.title && <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{g.title}</p>}
          {g.entities.map((e) => (
            <NavItem key={e.key} id={e.key} active={page === e.key} onClick={() => (zoneLayout ? goModule(e) : go(e.key))} icon={Table2} emoji={e.icon} label={e.labelPlural} count={zoneLayout && venueKind && venue.state ? (moduleCount(moduleForEntity(zoneLayout, e), venue.state.data, venue.state.members.length) ?? undefined) : zoneLayout ? undefined : data.records[e.key]?.length} />
          ))}
        </div>
      ))}
      {manage && (
        <div className="mt-3 space-y-1 border-t border-slate-100 pt-3">
          <a href={`/projets/${projectId}?onglet=equipe`} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-100"><Users className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />Utilisateurs et accès</a>
          <a href={`/projets/${projectId}?onglet=parametres`} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-100"><Settings2 className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />Paramètres</a>
        </div>
      )}
    </nav>
  );

  // Barre du bas sur téléphone. Avec un espace de travail (plan) : Espace, Plan 2D, Configurer le
  // plan et Menu (les tableaux restent dans « Menu »). Sinon : accès direct aux premiers modules.
  const canConfigure = (role === "owner" || role === "admin" || role === "manager") && (perms === null || perms.includes("parametres"));
  const [wsCommand, setWsCommand] = useState<{ kind: "configure"; n: number } | { kind: "zone"; zone: string; option?: string; n: number } | null>(null);
  const tabs: { id: string; label: string; icon: LucideIcon }[] = ws.enabled
    ? [{ id: "__workspace", label: "Espace", icon: Building2 }, { id: "__plan2d", label: "Plan 2D", icon: MapIcon }, ...(dataAllowed ? [{ id: "__dashboard", label: "Tableau", icon: LayoutDashboard }] : []), ...(canConfigure ? [{ id: "__configure", label: "Configurer", icon: Settings2 }] : [])]
    : [...(dataAllowed ? [{ id: "__dashboard", label: "Accueil", icon: LayoutDashboard }] : []), ...entities.map((e) => ({ id: e.key, label: e.labelPlural, icon: Table2 }))].slice(0, 4);
  const tabPage = page === "__workspace" && prefs.render === "2d" ? "__plan2d" : page;
  const goTab = (id: string) => {
    if (id === "__workspace") return void (save({ render: "3d" }), go("__workspace"));
    if (id === "__plan2d") return void (save({ render: "2d" }), go("__workspace"));
    if (id === "__configure") return void (go("__workspace"), setWsCommand({ kind: "configure", n: Date.now() }));
    go(id);
  };

  return (
    <div style={style} className={`flex w-full max-w-full overflow-x-clip bg-slate-50 text-slate-900 ${compact ? "min-h-[640px] rounded-2xl" : "min-h-dvh"}`}>
      <aside className={`no-print hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white p-4 lg:flex ${compact ? "rounded-l-2xl" : ""}`}>
        <Brand spec={spec} />
        <div className="mt-6 flex-1">{nav}</div>
        <p className="text-xs text-slate-600">
          Rôle : {ROLE_LABELS[role]}
          <br />
          {mode === "live" ? "Données réelles" : mode === "local" ? "Démo — données dans ce navigateur" : "Aperçu — données de démonstration"}
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
          <div className="flex min-w-0 items-center gap-2 lg:hidden">
            {(!ws.enabled || dataAllowed) && <button className="rounded-lg border border-slate-200 px-3 py-2" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-label="Menu"><Menu className="h-4 w-4" aria-hidden /></button>}
            <Brand spec={spec} small />
          </div>
          <div className="relative hidden min-w-0 flex-1 items-center gap-4 lg:flex">
            <h1 className="shrink-0 truncate text-sm font-semibold text-slate-700">{current ? current.labelPlural : page === "__workspace" ? "Espace de travail" : "Tableau de bord"}</h1>
            {dataAllowed && (
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher dans toutes vos fiches…" aria-label="Rechercher dans toutes vos fiches" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white" />
                {search.trim().length >= 2 && (
                  <div className="absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg" role="listbox">
                    {globalSearch(spec, data.records as never, search, entities.map((e) => e.key)).map((r) => (
                      <button key={`${r.entity}-${r.id}`} className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => { setSearch(""); goSmart(r.entity, r.id); }}>
                        <span aria-hidden>{r.icon}</span><span className="min-w-0 flex-1"><span className="block truncate font-medium text-slate-900">{r.title}</span><span className="block truncate text-xs text-slate-500">{r.entityLabel}{r.detail ? ` · ${r.detail}` : ""}</span></span>
                      </button>
                    ))}
                    {globalSearch(spec, data.records as never, search, entities.map((e) => e.key)).length === 0 && <p className="px-3 py-3 text-sm text-slate-500">Aucune fiche trouvée.</p>}
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5 text-xs sm:gap-2">
            {manage && <a href={`/projets/${projectId}?onglet=modifier`} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800 hover:border-slate-300"><Pencil className="h-3.5 w-3.5" aria-hidden /><span className="hidden sm:inline">Modifier mon mini-logiciel</span><span className="hidden min-[460px]:inline sm:hidden">Modifier</span></a>}
            {mode !== "live" && <span className="rounded-full bg-amber-100 px-2.5 py-1 font-medium text-amber-800">Démo</span>}
            {mode === "live" && !compact && <NotificationBell />}
            {data.pending > 0 && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-800">{data.pending} en attente d&apos;envoi</span>}
            <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 ${data.online ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`} role="status">
              <span className={`h-2 w-2 rounded-full ${data.online ? "bg-green-600" : "bg-red-500"}`} />
              <span className="hidden sm:inline">{data.online ? "En ligne" : "Hors ligne"}</span>
              <span className="sr-only sm:hidden">{data.online ? "En ligne" : "Hors ligne"}</span>
            </span>
          </div>
        </header>
        {menuOpen && (!ws.enabled || dataAllowed) && <div className="no-print border-b border-slate-200 bg-white p-3 lg:hidden">{nav}</div>}

        <main className="flex-1 p-4 pb-32 sm:p-6 sm:pb-32 lg:pb-6">
          {data.error && (
            <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {data.error}
              <button className="font-medium underline" onClick={() => data.reload()}>Réessayer</button>
            </div>
          )}
          {!data.online && <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Vous êtes hors ligne. Les nouvelles fiches seront envoyées au retour du réseau ; la modification et la suppression nécessitent Internet.</p>}
          {current ? (
            <EntityView key={`${current.key}:${openRecord ?? ""}:${newKey === current.key ? "new" : ""}`} spec={spec} entity={current} role={role} data={data} notify={notify} openRecordId={openRecord} startNew={newKey === current.key} projectId={projectId} mode={mode} />
          ) : page === "__workspace" && ws.enabled ? (
            <WorkspaceView garage={garage} venue={venue} projectId={projectId} spec={spec} ws={ws} mode={mode} role={role} readable={entities.map((e) => e.key)} records={data.records} loading={data.loading} reload={data.reload} prefs={prefs} savePrefs={save} onOpen={goPlan} onClassic={dataAllowed ? () => go("__dashboard") : undefined} perms={perms} command={wsCommand} />
          ) : (
            <Dashboard2D demo={mode !== "live"} live={live} onZone={(zone) => { setWsCommand({ kind: "zone", zone, n: Date.now() }); go("__workspace"); }} spec={spec} readable={entities.map((e) => e.key)} records={Object.fromEntries(entities.map((e) => [e.key, rowsFor(e.key)]))} loading={data.loading || liveLoading} onOpen={(k, id) => goSmart(k, id)} onNew={(k) => (go(k), setNewKey(k))} canCreate={(k) => { const e = entities.find((x) => x.key === k); return Boolean(e && can(e, role, "create")); }} />
          )}
        </main>
        {panel && <StationPanel spec={spec} stations={ws.stations} target={panel} role={role} data={data} notify={notify} onClose={() => setPanel(null)} onSelect={setPanel} />}
        <BottomTabs withMenu={!ws.enabled} tabs={tabs} page={tabPage} onGo={goTab} menuOpen={menuOpen} onMenu={() => setMenuOpen((o) => !o)} />
      </div>
    </div>
  );
}

/** Barre d'onglets à encoche : le disque glisse vers l'onglet touché et l'icône s'y loge. */
function BottomTabs({ tabs, page, onGo, menuOpen, onMenu, withMenu = true }: { tabs: { id: string; label: string; icon: LucideIcon }[]; page: string; onGo: (id: string) => void; menuOpen: boolean; onMenu: () => void; withMenu?: boolean }) {
  const active = withMenu && menuOpen ? "__menu" : tabs.some((t) => t.id === page) ? page : withMenu ? "__menu" : (tabs[0]?.id ?? "");
  const { ref, box, animate } = useSlidingIndicator<HTMLUListElement>(active);
  const items = withMenu ? [...tabs, { id: "__menu", label: "Menu", icon: Menu }] : tabs;
  return (
    <nav aria-label="Navigation rapide" className="no-print sticky bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-7 lg:hidden">
      <ul ref={ref} className="relative mx-auto flex max-w-md rounded-2xl bg-slate-900 px-1 shadow-xl shadow-slate-900/20">
        <SlidingNotch box={box} animate={animate} color="var(--app-primary)" ring="#f8fafc" />
        {items.map((t) => {
          const on = t.id === active;
          return (
            <li key={t.id} data-tab={t.id} className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => (t.id === "__menu" ? onMenu() : onGo(t.id))}
                aria-current={on && t.id !== "__menu" ? "page" : undefined}
                aria-expanded={t.id === "__menu" ? menuOpen : undefined}
                className="tab-press relative flex w-full flex-col items-center gap-1 px-1 pb-2 pt-3 text-[11px]"
              >
                <t.icon className={`tab-raise h-5 w-5 ${on ? "-translate-y-[22px] text-white" : "text-slate-400"}`} aria-hidden />
                <span className={`tab-label block max-w-full truncate ${on ? "-translate-y-2 font-semibold text-white" : "text-slate-400"}`}>{t.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Brand({ spec, small }: { spec: AppSpec; small?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {spec.theme.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={spec.theme.logoUrl} alt="" className={`${small ? "h-8 w-8" : "h-10 w-10"} rounded-xl object-cover`} referrerPolicy="no-referrer" />
      ) : (
        <span className={`grid ${small ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm"} shrink-0 place-items-center rounded-xl font-bold text-white`} style={{ background: `linear-gradient(135deg, ${spec.theme.primary}, ${spec.theme.accent})` }}>
          {spec.theme.logoText}
        </span>
      )}
      <span className={`truncate font-semibold ${small ? "text-sm" : ""}`}>{spec.name}</span>
    </div>
  );
}

function NavItem({ id, active, onClick, icon: Icon, emoji, label, count }: { id: string; active: boolean; onClick: () => void; icon: LucideIcon; emoji?: string; label: string; count?: number }) {
  return (
    <button data-tab={id} onClick={onClick} aria-current={active ? "page" : undefined} className={`relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm transition-colors duration-300 ${active ? "font-semibold text-white" : "text-slate-600 hover:bg-slate-100"}`}>
      {emoji ? <span className="grid h-5 w-5 shrink-0 place-items-center text-[15px] leading-none" aria-hidden>{emoji}</span> : <Icon key={active ? "on" : "off"} className={`h-4 w-4 shrink-0 ${active ? "tab-pop" : "text-slate-500"}`} aria-hidden />}
      <span className="flex-1 truncate">{label}</span>
      {count !== undefined && <span className={`text-xs ${active ? "text-white/80" : "text-slate-600"}`}>{count}</span>}
    </button>
  );
}

function DataAssistant({ projectId, mode, spec, localRecords }: { projectId: string; mode: DataMode; spec: AppSpec; localRecords?: Record<string, Rec[]> }) {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState("");
  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 3) return;
    setLoading(true);
    setError("");
    try {
      if (mode === "local") {
        // Démo : même calcul que le serveur, exécuté sur les données du navigateur.
        const plan = planWithRules(spec, q);
        const rows = (localRecords?.[plan.entity] ?? []).map((r) => ({ id: r.id, data: r.data, created_at: r.created_at }));
        setAnswer({ ...executePlan(spec, plan, rows), mode: "Données de démonstration", engine: "rules" });
        return;
      }
      setAnswer(await api<Answer>(`/api/apps/${projectId}/ask`, { body: { mode, question: q } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur");
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className="no-print rounded-2xl border border-slate-200 bg-white p-4" aria-labelledby="assistant-title">
      <h3 id="assistant-title" className="flex items-center gap-2 font-semibold"><MessageSquare className="h-4 w-4 text-slate-500" aria-hidden />Assistant de données</h3>
      <p className="text-xs text-slate-500">Exemples : « Combien ai-je vendu cette semaine ? », « Quels produits sont presque épuisés ? »</p>
      <form onSubmit={ask} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="ask" className="sr-only">Votre question</label>
        <input id="ask" value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} placeholder="Posez une question sur vos données…" className="w-full rounded-xl border border-slate-300 px-3 py-2.5" />
        <button disabled={loading} className="rounded-xl px-4 py-2.5 font-semibold text-white disabled:opacity-60" style={{ background: "var(--app-primary)" }}>
          {loading ? "Calcul…" : "Demander"}
        </button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      {answer && (
        <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm" aria-live="polite">
          <p className="font-medium text-slate-900">{answer.answer}</p>
          <p className="mt-2 text-xs text-slate-500">
            <strong>Période :</strong> {answer.period || "—"} · <strong>Base de calcul :</strong> {answer.basis || "—"} · {answer.mode}
          </p>
          {answer.missing.length > 0 && <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-700"><TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />{answer.missing.join(" ")}</p>}
          <p className="mt-1 text-[11px] text-slate-600">Chiffres calculés directement sur vos données ({answer.engine === "ai" ? "question interprétée par l'IA" : "question interprétée par règles"}).</p>
        </div>
      )}
    </section>
  );
}
