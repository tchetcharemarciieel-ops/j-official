import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ adminClient: () => ({}) }));
process.env.PASSWORD_RESET_SECRET = "secret-de-test";

const { hashCode, hashToken, newCode, newToken, sameHash, CODE_TTL_MS, MAX_ATTEMPTS } = await import("@/lib/password-reset");
const { resetCodeMail } = await import("@/lib/mailer");

describe("codes de réinitialisation du mot de passe", () => {
  it("génère toujours 6 chiffres, au hasard", () => {
    const codes = new Set(Array.from({ length: 300 }, () => newCode()));
    for (const c of codes) expect(c).toMatch(/^\d{6}$/);
    expect(codes.size).toBeGreaterThan(250);
  });
  it("ne conserve qu'une empreinte : liée à l'adresse, jamais le code lui-même", () => {
    const h = hashCode("a@exemple.com", "123456");
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toContain("123456");
    expect(sameHash(h, hashCode("a@exemple.com", "123456"))).toBe(true);
    expect(sameHash(h, hashCode("a@exemple.com", "123457"))).toBe(false);
    expect(sameHash(h, hashCode("b@exemple.com", "123456"))).toBe(false);
  });
  it("jeton à usage unique : long, aléatoire et haché", () => {
    const t = newToken();
    expect(t.length).toBeGreaterThanOrEqual(40);
    expect(newToken()).not.toBe(t);
    expect(hashToken(t)).not.toContain(t);
  });
  it("durée de 5 minutes et 5 essais au plus", () => {
    expect(CODE_TTL_MS).toBe(300_000);
    expect(MAX_ATTEMPTS).toBe(5);
  });
  it("l'e-mail contient le code et la durée", () => {
    const m = resetCodeMail("012345", 5);
    expect(m.subject).toContain("012345");
    expect(m.html).toContain("012345");
    expect(m.text).toContain("5 minutes");
  });
});
