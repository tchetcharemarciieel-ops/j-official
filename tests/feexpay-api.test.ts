import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { feexpayInit, safeFeexpayUrl, FEEXPAY_INIT_URL } from "@/lib/feexpay-api";

const input = { amountXof: 15000, description: "MiniSoft RCA · formule Pro", callbackInfo: "pay-1", customer: { firstName: "Awa", lastName: "Test", email: "awa@example.com" } };
const ok = { reference: "REF123", message: "Accepted", payment_url: "https://checkout.feexpay.me/checkout/card-details?ref=REF123", status: "PENDING", expires_at: "2026-12-31T10:00:00.000Z" };
const reply = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  vi.stubEnv("FEEXPAY_TOKEN", "fp_test_token");
  vi.stubEnv("FEEXPAY_SHOP_ID", "shop_1");
});
afterEach(() => vi.unstubAllEnvs());

describe("FeexPay : initialisation", () => {
  it("appelle l'adresse officielle avec la clé en Bearer et renvoie la page de paiement", async () => {
    const f = reply(ok);
    const r = await feexpayInit(input, f as unknown as typeof fetch);
    expect(r).toEqual({ reference: "REF123", paymentUrl: ok.payment_url, status: "PENDING", expiresAt: ok.expires_at });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(FEEXPAY_INIT_URL);
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer fp_test_token");
    const sent = JSON.parse(String(init.body));
    expect(sent).toMatchObject({ shop: "shop_1", amount: "15000", currency: "XOF", callback_info: "pay-1", email: "awa@example.com" });
    expect(sent).not.toHaveProperty("phoneNumber");
    expect(sent).not.toHaveProperty("city");
  });
  it("refuse une adresse de paiement hors feexpay.me", async () => {
    await expect(feexpayInit(input, reply({ ...ok, payment_url: "https://evil.example/pay" }) as unknown as typeof fetch)).rejects.toThrow(/page de paiement/);
    expect(safeFeexpayUrl("http://checkout.feexpay.me/x")).toBeNull();
    expect(safeFeexpayUrl("https://feexpay.me.evil.com/x")).toBeNull();
  });
  it("remonte le refus de FeexPay et sans clé n'appelle rien", async () => {
    await expect(feexpayInit(input, reply({ message: "Invalid shop" }, 400) as unknown as typeof fetch)).rejects.toThrow("Invalid shop");
    vi.stubEnv("FEEXPAY_TOKEN", "");
    const f = reply(ok);
    await expect(feexpayInit(input, f as unknown as typeof fetch)).rejects.toThrow(/pas encore configuré/);
    expect(f).not.toHaveBeenCalled();
  });
});
