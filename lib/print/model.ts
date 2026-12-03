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
