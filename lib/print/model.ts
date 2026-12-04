/**
 * Imprimerie / copy-shop : règles de la réception de fichiers par QR code (fonctions pures, testées).
 * Un fichier n'est accepté que s'il a une extension autorisée, une taille raisonnable et un contenu
 * qui correspond à son type (signature des premiers octets) : un exécutable renommé en .pdf est refusé.
 */
export const PRINT_MAX_BYTES = 20 * 1024 * 1024;
export const PRINT_BUCKET = "print-files";
/** Les fichiers des travaux terminés (retirés ou annulés) sont supprimés après ce délai. */
export const PRINT_KEEP_DAYS = 7;

export const PRINT_OPTIONS = {
  couleur: ["Noir et blanc", "Couleur"],
  recto_verso: ["Recto seul", "Recto-verso"],
  format: ["A4", "A3", "A5", "Autre"],
  finition: ["Aucune", "Agrafé", "Relié", "Plastifié"],
} as const;
export const PRINT_STATUSES = ["Reçu", "En impression", "Prêt", "Retiré", "Annulé"] as const;

type Kind = "pdf" | "png" | "jpg" | "zip" | "ole" | "text";
const TYPES: Record<string, Kind> = { pdf: "pdf", png: "png", jpg: "jpg", jpeg: "jpg", docx: "zip", xlsx: "zip", pptx: "zip", odt: "zip", doc: "ole", xls: "ole", ppt: "ole", txt: "text" };
export const PRINT_EXTENSIONS = Object.keys(TYPES);

export const fileExt = (name: string) => (name.split(".").length > 1 ? (name.split(".").pop() ?? "").toLowerCase() : "");

/** Nom de fichier sûr : sans chemin ni caractères spéciaux, 80 caractères au plus, extension conservée. */
export function safeFileName(name: string): string {
  const ext = fileExt(name);
  const base = name.replace(/\.[^.]*$/, "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^[._-]+|[._-]+$/g, "").slice(0, 60);
  return `${base || "fichier"}.${ext}`;
}

export function checkFileMeta(name: string, size: number): { ok: true; ext: string } | { ok: false; error: string } {
  const ext = fileExt(name);
  if (!TYPES[ext]) return { ok: false, error: `Format non accepté. Formats acceptés : ${PRINT_EXTENSIONS.join(", ")}.` };
  if (!(size > 0)) return { ok: false, error: "Le fichier est vide." };
  if (size > PRINT_MAX_BYTES) return { ok: false, error: `Fichier trop lourd (${Math.round(PRINT_MAX_BYTES / 1048576)} Mo au maximum).` };
  return { ok: true, ext };
}

/** Le contenu correspond-il à l'extension annoncée ? (signature des premiers octets) */
export function matchesSignature(ext: string, head: Uint8Array): boolean {
  const kind = TYPES[ext];
  const at = (...b: number[]) => b.every((v, i) => head[i] === v);
  switch (kind) {
    case "pdf":
      return at(0x25, 0x50, 0x44, 0x46); // %PDF
    case "png":
      return at(0x89, 0x50, 0x4e, 0x47);
    case "jpg":
      return at(0xff, 0xd8, 0xff);
    case "zip":
      return at(0x50, 0x4b, 0x03, 0x04);
    case "ole":
      return at(0xd0, 0xcf, 0x11, 0xe0);
    case "text":
      return !head.includes(0);
    default:
      return false;
  }
}

export const PRINT_REF_PREFIX = "IMP-";
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
/** N° de travail lisible (6 caractères sans lettres ambiguës). */
export function newPrintReference(rand: (n: number) => number = (n) => Math.floor(Math.random() * n)): string {
  return PRINT_REF_PREFIX + Array.from({ length: 6 }, () => ALPHABET[rand(ALPHABET.length)]).join("");
}

export type PrintIntake = { client: string; telephone: string | null; copies: number; couleur: string; recto_verso: string; format: string; finition: string; note: string | null };

const PHONE_RE = /^\+?[0-9 ().-]{6,20}$/;
const oneOf = (list: readonly string[], v: unknown, fallback: string) => (typeof v === "string" && list.includes(v) ? v : fallback);

/** Valide les champs du formulaire public (le nom est obligatoire, le téléphone facultatif). */
export function parsePrintIntake(input: Record<string, unknown>): { ok: true; data: PrintIntake } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const client = typeof input.client === "string" ? input.client.trim() : "";
  if (client.length < 2) errors.client = "Indiquez votre nom (2 caractères au moins).";
  if (client.length > 80) errors.client = "80 caractères au maximum.";
  const phoneRaw = typeof input.telephone === "string" ? input.telephone.trim() : "";
  if (phoneRaw && !PHONE_RE.test(phoneRaw)) errors.telephone = "Numéro invalide.";
  const copies = Number(String(input.copies ?? "1").trim() || "1");
  if (!Number.isInteger(copies) || copies < 1 || copies > 1000) errors.copies = "Nombre de copies entre 1 et 1000.";
  const note = typeof input.note === "string" ? input.note.trim().slice(0, 500) : "";
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      client,
      telephone: phoneRaw || null,
      copies,
      couleur: oneOf(PRINT_OPTIONS.couleur, input.couleur, "Noir et blanc"),
      recto_verso: oneOf(PRINT_OPTIONS.recto_verso, input.recto_verso, "Recto seul"),
      format: oneOf(PRINT_OPTIONS.format, input.format, "A4"),
      finition: oneOf(PRINT_OPTIONS.finition, input.finition, "Aucune"),
      note: note || null,
    },
  };
}

/* ───────────── Réglages, prix et rapports de l'imprimerie ───────────── */

export const PRINT_SETTINGS_ENTITY = "reglages";
export const PRINT_CURRENCIES = {
  XAF: { label: "FCFA", name: "Franc CFA (XAF)", decimals: 0 },
  XOF: { label: "FCFA", name: "Franc CFA (XOF)", decimals: 0 },
  EUR: { label: "€", name: "Euro", decimals: 2 },
  USD: { label: "$", name: "Dollar américain", decimals: 2 },
  CDF: { label: "FC", name: "Franc congolais", decimals: 0 },
  GNF: { label: "GNF", name: "Franc guinéen", decimals: 0 },
} as const;
export type PrintCurrency = keyof typeof PRINT_CURRENCIES;

export type PrintSettings = { adresse: string; telephone: string; devise: PrintCurrency; prix_nb: number | null; prix_couleur: number | null; message: string; logo: string | null };

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Réglages lus d'une fiche (valeurs par défaut si la fiche n'existe pas encore ou est incomplète). */
export function printSettings(data: Record<string, unknown> | null | undefined): PrintSettings {
  const d = data ?? {};
  const logo = typeof d.logo === "string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(d.logo) && d.logo.length < 200_000 ? d.logo : null;
  return {
    adresse: str(d.adresse, 200),
    telephone: str(d.telephone, 30),
    devise: typeof d.devise === "string" && d.devise in PRINT_CURRENCIES ? (d.devise as PrintCurrency) : "XAF",
    prix_nb: num(d.prix_nb),
    prix_couleur: num(d.prix_couleur),
    message: str(d.message, 300),
    logo,
  };
}

export function printMoney(n: number | null | undefined, code: PrintCurrency = "XAF"): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  const c = PRINT_CURRENCIES[code] ?? PRINT_CURRENCIES.XAF;
  const v = c.decimals ? n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(n).toLocaleString("fr-FR");
  return `${v.replace(/[\u202f\u00a0]/g, " ")} ${c.label}`;
}

/** Prix conseillé : pages × copies × tarif de la page (noir et blanc ou couleur). Vide si une donnée manque. */
export function suggestPrice(job: { pages?: unknown; copies?: unknown; couleur?: unknown }, s: Pick<PrintSettings, "prix_nb" | "prix_couleur">): number | null {
  const pages = Number(job.pages);
  const copies = Number(job.copies ?? 1);
  const rate = job.couleur === "Couleur" ? s.prix_couleur : s.prix_nb;
  if (!Number.isFinite(pages) || pages < 1 || !Number.isFinite(copies) || copies < 1 || rate === null) return null;
  return Math.round(pages * copies * rate * 100) / 100;
}

export type PrintJob = { id: string; data: Record<string, unknown>; created_at: string; updated_at: string };

/* ───────────── Clients : enregistrés automatiquement à chaque commande ───────────── */

/** Chiffres du numéro seulement (sans indicatif pays répété), pour reconnaître un client malgré les espaces et les « + ». */
export const phoneKey = (v: unknown): string => {
  const d = String(v ?? "").replace(/\D/g, "");
  return d.length > 8 ? d.slice(-8) : d;
};
const nameKey = (v: unknown): string => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Fiche client existante qui correspond au nom et au téléphone d'un travail : même téléphone, sinon même nom sans téléphone connu. */
export function findClient<T extends { data: Record<string, unknown> }>(clients: T[], name: unknown, phone?: unknown): T | undefined {
  const pk = phoneKey(phone);
  if (pk.length >= 6) {
    const byPhone = clients.find((c) => phoneKey(c.data.telephone) === pk);
    if (byPhone) return byPhone;
  }
  const nk = nameKey(name);
  if (!nk) return undefined;
  return clients.find((c) => nameKey(c.data.nom) === nk && (pk.length < 6 || phoneKey(c.data.telephone).length < 6));
}

/** Fiche client créée à partir d'un travail reçu (nom obligatoire, téléphone si donné). */
export function clientFromJob(job: { client?: unknown; telephone?: unknown }): Record<string, unknown> | null {
  const nom = typeof job.client === "string" ? job.client.trim().slice(0, 80) : "";
  if (nom.length < 2) return null;
  const tel = typeof job.telephone === "string" ? job.telephone.trim().slice(0, 20) : "";
  return { nom, ...(tel ? { telephone: tel } : {}), type: "Particulier", statut: "Actif", notes: "Enregistré automatiquement à sa première commande." };
}

export type ClientStat = { key: string; nom: string; telephone: string; jobs: PrintJob[]; count: number; spent: number; toCollect: number; last: string; recordId: string | null };

/** Chaque client avec ses travaux, ce qu'il a payé (travaux prêts ou retirés), ce qu'il doit encore retirer et sa dernière visite. */
export function printClientStats(jobs: PrintJob[], clients: { id: string; data: Record<string, unknown>; created_at?: string }[]): ClientStat[] {
  const out: ClientStat[] = clients.map((c) => ({ key: c.id, nom: String(c.data.nom ?? "Client"), telephone: String(c.data.telephone ?? ""), jobs: [], count: 0, spent: 0, toCollect: 0, last: c.created_at ?? "", recordId: c.id }));
  for (const j of jobs) {
    const name = j.data.client;
    let st = findClient(out.map((x) => ({ data: { nom: x.nom, telephone: x.telephone }, x })), name, j.data.telephone)?.x;
    if (!st) {
      const nom = typeof name === "string" && name.trim() ? name.trim() : "Client sans nom";
      st = { key: `job:${nameKey(nom)}|${phoneKey(j.data.telephone)}`, nom, telephone: String(j.data.telephone ?? ""), jobs: [], count: 0, spent: 0, toCollect: 0, last: "", recordId: null };
      out.push(st);
    }
    st.jobs.push(j);
    st.count++;
    const price = num(j.data.prix) ?? 0;
    const status = String(j.data.statut ?? "Reçu");
    if (status === "Retiré") st.spent += price;
    if (status === "Prêt") st.toCollect += price;
    if (j.created_at > st.last) st.last = j.created_at;
    if (!st.telephone && typeof j.data.telephone === "string") st.telephone = j.data.telephone;
  }
  return out.sort((a, b) => b.last.localeCompare(a.last));
}

export const PRINT_PERIODS = { today: "Aujourd'hui", week: "7 jours", month: "30 jours", all: "Tout" } as const;
export type PrintPeriod = keyof typeof PRINT_PERIODS;

/** Début de la période, à minuit (heure locale du navigateur), ou null pour « Tout ». */
export function periodStart(period: PrintPeriod, now = new Date()): Date | null {
  if (period === "all") return null;
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (period === "today" ? 0 : period === "week" ? 6 : 29));
  return d;
}

const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const tally = (items: string[]) => Object.entries(items.reduce<Record<string, number>>((m, k) => ((m[k] = (m[k] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);

/**
 * Rapport d'une période : recettes (travaux prêts ou retirés créés dans la période), dépenses datées dans la période,
 * pages imprimées, panier moyen, meilleurs clients, répartition des options et recettes par jour.
 */
export function printPeriodReport(jobs: PrintJob[], expenses: { data: Record<string, unknown> }[], period: PrintPeriod, now = new Date()) {
  const from = periodStart(period, now);
  const inJobs = jobs.filter((j) => !from || new Date(j.created_at) >= from);
  const inExp = expenses.filter((e) => {
    if (!from) return true;
    const d = typeof e.data.date === "string" ? new Date(`${e.data.date.slice(0, 10)}T12:00:00`) : null;
    return d ? d >= from : true;
  });
  const done = inJobs.filter((j) => ["Prêt", "Retiré"].includes(String(j.data.statut ?? "")));
  const revenue = done.reduce((a, j) => a + (num(j.data.prix) ?? 0), 0);
  const spent = inExp.reduce((a, e) => a + (num(e.data.montant) ?? 0), 0);
  const active = inJobs.filter((j) => String(j.data.statut ?? "Reçu") !== "Annulé");
  const pages = active.reduce((a, j) => a + (num(j.data.pages) ?? 0) * (num(j.data.copies) ?? 1), 0);
  const unpriced = done.filter((j) => num(j.data.prix) === null || num(j.data.prix) === 0).length;
  const spans = period === "today" ? 1 : period === "week" ? 7 : period === "month" ? 30 : 14;
  const days: { day: string; jobs: number; revenue: number }[] = [];
  for (let i = spans - 1; i >= 0; i--) days.push({ day: localDay(new Date(now.getTime() - i * 86400_000)), jobs: 0, revenue: 0 });
  const byDay = new Map(days.map((d) => [d.day, d]));
  for (const j of inJobs) {
    const slot = byDay.get(localDay(new Date(j.created_at)));
    if (!slot) continue;
    slot.jobs++;
    if (["Prêt", "Retiré"].includes(String(j.data.statut ?? ""))) slot.revenue += num(j.data.prix) ?? 0;
  }
  const clients = new Map<string, { nom: string; jobs: number; spent: number }>();
  for (const j of inJobs) {
    const nom = String(j.data.client ?? "").trim() || "Client sans nom";
    const k = `${nameKey(nom)}|${phoneKey(j.data.telephone)}`;
    const c = clients.get(k) ?? { nom, jobs: 0, spent: 0 };
    c.jobs++;
    if (["Prêt", "Retiré"].includes(String(j.data.statut ?? ""))) c.spent += num(j.data.prix) ?? 0;
    clients.set(k, c);
  }
  const byCat = Object.entries(inExp.reduce<Record<string, number>>((m, e) => { const k = String(e.data.categorie ?? "Autre"); m[k] = (m[k] ?? 0) + (num(e.data.montant) ?? 0); return m; }, {})).sort((a, b) => b[1] - a[1]);
  return {
    jobs: inJobs, total: inJobs.length, revenue, spent, result: revenue - spent,
    toCollect: inJobs.filter((j) => j.data.statut === "Prêt").reduce((a, j) => a + (num(j.data.prix) ?? 0), 0),
    average: done.length ? revenue / done.length : 0, pages, unpriced, days,
    topClients: [...clients.values()].sort((a, b) => b.spent - a.spent || b.jobs - a.jobs).slice(0, 5),
    colors: tally(active.map((j) => String(j.data.couleur ?? "Noir et blanc"))),
    sides: tally(active.map((j) => String(j.data.recto_verso ?? "Recto seul"))),
    formats: tally(active.map((j) => String(j.data.format ?? "A4"))),
    finishes: tally(active.filter((j) => j.data.finition && j.data.finition !== "Aucune").map((j) => String(j.data.finition))),
    origins: tally(inJobs.map((j) => (String(j.data.origine ?? "Comptoir").startsWith("En ligne") ? "QR code" : "Comptoir"))),
    expenseByCategory: byCat,
  };
}

/** Export CSV des travaux (séparateur point-virgule, lisible dans Excel en français). */
export function printJobsCsv(jobs: PrintJob[]): string {
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["Date", "N° de travail", "Client", "Téléphone", "Copies", "Pages", "Couleur", "Format", "Statut", "Prix", "Origine"];
  const rows = jobs.map((j) => [j.created_at.slice(0, 10), j.data.reference, j.data.client, j.data.telephone, j.data.copies, j.data.pages, j.data.couleur, j.data.format, j.data.statut, j.data.prix, j.data.origine].map(cell).join(";"));
  return `\ufeff${[head.map(cell).join(";"), ...rows].join("\r\n")}`;
}

/** Chiffres de l'imprimerie : travaux par statut, recettes des travaux prêts ou retirés, dépenses, résultat. */
export function printReport(jobs: PrintJob[], expenses: { data: Record<string, unknown> }[], now = new Date()) {
  const byStatus: Record<string, number> = Object.fromEntries(PRINT_STATUSES.map((x) => [x, 0]));
  let revenue = 0;
  let pending = 0;
  let today = 0;
  const day = now.toISOString().slice(0, 10);
  const perDay: Record<string, number> = {};
  for (let i = 6; i >= 0; i--) perDay[new Date(now.getTime() - i * 86400_000).toISOString().slice(0, 10)] = 0;
  for (const j of jobs) {
    const st = String(j.data.statut ?? "Reçu");
    byStatus[st] = (byStatus[st] ?? 0) + 1;
    const price = num(j.data.prix) ?? 0;
    if (st === "Prêt" || st === "Retiré") revenue += price;
    if (st === "Prêt") pending += price;
    const created = j.created_at.slice(0, 10);
    if (created === day) today++;
    if (created in perDay) perDay[created]! += 1;
  }
  const spent = expenses.reduce((a, e) => a + (num(e.data.montant) ?? 0), 0);
  return { byStatus, revenue, spent, result: revenue - spent, unpaidReady: pending, today, perDay, total: jobs.length };
}
