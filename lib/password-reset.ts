import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { adminClient } from "./supabase/admin";

export const CODE_TTL_MS = 5 * 60 * 1000;
export const TOKEN_TTL_MS = 10 * 60 * 1000;
export const MAX_ATTEMPTS = 5;
/** Limites d'envoi : un code toutes les 30 s au plus, 3 par heure et par adresse, 10 par heure et par IP. */
export const MIN_GAP_MS = 30 * 1000;
export const MAX_PER_EMAIL_HOUR = 3;
export const MAX_PER_IP_HOUR = 10;

function secret() {
  const s = process.env.PASSWORD_RESET_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_GATEWAY_KEY;
  if (!s) throw new Error("reset_secret_missing");
  return s;
}
/** Empreinte du code : HMAC avec un secret du serveur, liée à l'adresse (le code lui-même n'est jamais stocké). */
export const hashCode = (email: string, code: string) => createHmac("sha256", secret()).update(`${email}:${code}`).digest("hex");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export const newToken = () => randomBytes(32).toString("base64url");
export function sameHash(a: string, b: string) {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

type Row = { id: string; email: string; user_id: string | null; code_hash: string; expires_at: string; attempts: number; verified_at: string | null; token_hash: string | null; token_expires_at: string | null; used_at: string | null; created_at: string };

export async function findUserId(email: string): Promise<string | null> {
  const { data, error } = await adminClient().rpc("find_user_id_by_email", { p_email: email });
  if (error) throw new Error(`lookup_failed:${error.message}`);
  return (data as string | null) ?? null;
}

/** Combien de codes ont été demandés récemment (pour l'adresse et pour l'IP) et quand le dernier a été envoyé. */
export async function recentRequests(email: string, ip: string) {
  const since = new Date(Date.now() - 3600_000).toISOString();
  const db = adminClient();
  const [byEmail, byIp] = await Promise.all([
    db.from("password_reset_codes").select("created_at").eq("email", email).gte("created_at", since).order("created_at", { ascending: false }),
    db.from("password_reset_codes").select("id", { count: "exact", head: true }).eq("ip", ip).gte("created_at", since),
  ]);
  if (byEmail.error) throw new Error(byEmail.error.message);
  const times = (byEmail.data ?? []).map((r) => Date.parse(r.created_at as string));
  return { emailCount: times.length, lastAt: times[0] ?? 0, ipCount: byIp.count ?? 0 };
}

/** Enregistre un nouveau code (haché) et invalide les précédents de cette adresse. */
export async function storeCode(email: string, userId: string | null, code: string, ip: string) {
  const db = adminClient();
  await db.from("password_reset_codes").update({ used_at: new Date().toISOString() }).eq("email", email).is("used_at", null);
  const { error } = await db.from("password_reset_codes").insert({ email, user_id: userId, code_hash: hashCode(email, code), expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString(), ip });
  if (error) throw new Error(error.message);
}

async function latestOpen(email: string): Promise<Row | null> {
  const { data, error } = await adminClient().from("password_reset_codes").select("*").eq("email", email).is("used_at", null).order("created_at", { ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  return (data?.[0] as Row | undefined) ?? null;
}

export type VerifyResult = { ok: true; token: string } | { ok: false; reason: "invalid" | "expired" | "locked" };

/** Vérifie le code ; en cas de succès, émet un jeton à usage unique pour choisir le nouveau mot de passe. */
export async function verifyCode(email: string, code: string): Promise<VerifyResult> {
  const row = await latestOpen(email);
  const db = adminClient();
  if (!row || row.verified_at) return { ok: false, reason: "expired" };
  if (Date.parse(row.expires_at) < Date.now()) {
    await db.from("password_reset_codes").update({ used_at: new Date().toISOString() }).eq("id", row.id);
    return { ok: false, reason: "expired" };
  }
  if (row.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "locked" };
  if (!sameHash(row.code_hash, hashCode(email, code))) {
    const attempts = row.attempts + 1;
    await db.from("password_reset_codes").update(attempts >= MAX_ATTEMPTS ? { attempts, used_at: new Date().toISOString() } : { attempts }).eq("id", row.id);
    return { ok: false, reason: attempts >= MAX_ATTEMPTS ? "locked" : "invalid" };
  }
  if (!row.user_id) {
    // Adresse sans compte : même réponse qu'un code faux, sans rien révéler.
    await db.from("password_reset_codes").update({ attempts: row.attempts + 1 }).eq("id", row.id);
    return { ok: false, reason: "invalid" };
  }
  const token = newToken();
  const { error } = await db.from("password_reset_codes").update({ verified_at: new Date().toISOString(), token_hash: hashToken(token), token_expires_at: new Date(Date.now() + TOKEN_TTL_MS).toISOString() }).eq("id", row.id).is("verified_at", null);
  if (error) throw new Error(error.message);
  return { ok: true, token };
}

/** Consomme le jeton (une seule fois) et renvoie le compte dont le mot de passe doit changer. */
export async function consumeToken(email: string, token: string): Promise<string | null> {
  const db = adminClient();
  const { data, error } = await db.from("password_reset_codes").select("*").eq("email", email).eq("token_hash", hashToken(token)).is("used_at", null).limit(1);
  if (error) throw new Error(error.message);
  const row = data?.[0] as Row | undefined;
  if (!row || !row.user_id || !row.token_expires_at || Date.parse(row.token_expires_at) < Date.now()) return null;
  // Invalidation immédiate : plus aucun code ni jeton de cette adresse n'est utilisable.
  const { data: upd } = await db.from("password_reset_codes").update({ used_at: new Date().toISOString() }).eq("id", row.id).is("used_at", null).select("id");
  if (!upd?.length) return null;
  await db.from("password_reset_codes").update({ used_at: new Date().toISOString() }).eq("email", email).is("used_at", null);
  return row.user_id;
}
