import { describe, expect, it } from "vitest";
import { parseFeexpayTransaction } from "@/lib/feexpay";

const base = { reference: "r-1", order_id: "r-1", amount: 250, reseau: "MTN CI", callback_info: "", ref_operator: "" };

describe("FeexPay : lecture d'une transaction", () => {
  it("SUCCESSFUL → réussi", () => {
    expect(parseFeexpayTransaction({ ...base, status: "SUCCESSFUL", reason: "" })).toMatchObject({ reference: "r-1", state: "succeeded", amount: 250, network: "MTN CI" });
  });
  it("FAILED → échec avec la raison (non définitif : la même référence peut réussir ensuite)", () => {
    expect(parseFeexpayTransaction({ ...base, status: "FAILED", reason: "PAYER_NOT_FOUND" })).toMatchObject({ state: "failed", reason: "PAYER_NOT_FOUND" });
  });
  it("statut inconnu → en attente, jamais réussi", () => {
    expect(parseFeexpayTransaction({ ...base, status: "PENDING" })?.state).toBe("pending");
    expect(parseFeexpayTransaction({ ...base, status: "" })?.state).toBe("pending");
  });
  it("charge illisible → null", () => {
    expect(parseFeexpayTransaction(null)).toBeNull();
    expect(parseFeexpayTransaction({ status: "SUCCESSFUL", amount: 250 })).toBeNull();
    expect(parseFeexpayTransaction({ reference: "x", status: "SUCCESSFUL", amount: "abc" })).toBeNull();
  });
});
