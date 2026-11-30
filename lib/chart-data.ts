/**
 * Données des graphiques interactifs : chaque graphique part de la liste réelle des opérations (paiements,
 * dépenses, fiches…) et non de totaux déjà calculés. On peut ainsi regrouper par jour, semaine, mois ou année,
 * comparer deux périodes et, en touchant une valeur, retrouver exactement les opérations qui la composent.
 */
export type ChartOpen = { entity?: string; id?: string; zone?: string };
export type ChartEvent = { id: string; at: string; value: number; label: string; detail?: string; open: ChartOpen };
export type Granularity = "jour" | "semaine" | "mois" | "annee";
export const GRANULARITIES: { id: Granularity; label: string }[] = [
  { id: "jour", label: "Jour" },
  { id: "semaine", label: "Semaine" },
  { id: "mois", label: "Mois" },
  { id: "annee", label: "Année" },
];
/** Nombre de périodes affichées par défaut, et maximum navigable (zoom / déplacement). */
export const DEFAULT_COUNT: Record<Granularity, number> = { jour: 14, semaine: 12, mois: 12, annee: 5 };
export const MAX_COUNT: Record<Granularity, number> = { jour: 120, semaine: 60, mois: 48, annee: 10 };

const p2 = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
/** Jour local (AAAA-MM-JJ) d'une date ISO ; une date sans heure est gardée telle quelle. */
export function localDay(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : ymd(d);
}
const parseDay = (s: string) => new Date(`${s}T12:00:00`);

export function bucketKey(iso: string, g: Granularity): string {
  const day = localDay(iso);
  if (!day) return "";
  if (g === "jour") return day;
  if (g === "mois") return day.slice(0, 7);
  if (g === "annee") return day.slice(0, 4);
  const d = parseDay(day);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return ymd(d);
}

export function addBuckets(key: string, g: Granularity, n: number): string {
  if (g === "annee") return String(Number(key) + n);
  if (g === "mois") {
    const [y, m] = key.split("-").map(Number) as [number, number];
    const d = new Date(y, m - 1 + n, 1);
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
  }
  const d = parseDay(key);
  d.setDate(d.getDate() + n * (g === "jour" ? 1 : 7));
  return ymd(d);
}

export function bucketLabel(key: string, g: Granularity, long = false): string {
  if (g === "annee") return key;
  if (g === "mois") {
    const [y, m] = key.split("-").map(Number) as [number, number];
    return new Date(y, m - 1, 1).toLocaleDateString("fr-FR", long ? { month: "long", year: "numeric" } : { month: "short" });
  }
  const d = parseDay(key);
  if (g === "jour") return d.toLocaleDateString("fr-FR", long ? { weekday: "long", day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short" });
  const end = new Date(d);
  end.setDate(end.getDate() + 6);
  return long ? `Semaine du ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} au ${end.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}` : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export type Bucket = { key: string; label: string; long: string; value: number; count: number; events: ChartEvent[] };

/** Les `MAX_COUNT[g]` dernières périodes (la période en cours incluse), zéros compris : rien n'est inventé. */
export function buildBuckets(events: ChartEvent[], g: Granularity, now = new Date()): Bucket[] {
  const last = bucketKey(ymd(now), g);
  const n = MAX_COUNT[g];
  const map = new Map<string, ChartEvent[]>();
  for (const e of events) {
    const k = bucketKey(e.at, g);
    if (!k) continue;
    (map.get(k) ?? map.set(k, []).get(k)!).push(e);
  }
  const out: Bucket[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const key = addBuckets(last, g, -i);
    const evs = (map.get(key) ?? []).sort((a, b) => b.at.localeCompare(a.at));
    out.push({ key, label: bucketLabel(key, g), long: bucketLabel(key, g, true), value: evs.reduce((a, e) => a + e.value, 0), count: evs.length, events: evs });
  }
  return out;
}

/** Variation en pourcentage ; null quand la période de référence vaut 0 (aucune base de comparaison). */
export function pctChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

/** Fenêtre affichée : `count` périodes se terminant `offset` périodes avant la dernière, et la fenêtre précédente de même taille. */
export function windows(all: Bucket[], count: number, offset: number) {
  const end = all.length - offset;
  const start = Math.max(0, end - count);
  const cur = all.slice(start, end);
  const prev = all.slice(Math.max(0, start - cur.length), start);
  const sum = (b: Bucket[]) => b.reduce((a, x) => a + x.value, 0);
  return { cur, prev, curTotal: sum(cur), prevTotal: sum(prev), pct: pctChange(sum(cur), sum(prev)) };
}
