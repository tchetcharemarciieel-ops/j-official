import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, readJson, route } from "@/lib/api";
import { HttpError } from "@/lib/access";
import { adminAudit, assertAdminApi } from "@/lib/admin";
import { setProvider } from "@/lib/payment-providers";

const body = z.object({ provider: z.enum(["saspay", "feexpay", "zingopay"]), enabled: z.boolean().optional(), mode: z.enum(["test", "live"]).optional() });

/** Active ou désactive un prestataire de paiement, ou change son mode (test / production). */
export const PATCH = route(async (req) => {
  assertSameOrigin(req);
  const admin = await assertAdminApi();
  const { provider, enabled, mode } = body.parse(await readJson(req));
  if (enabled === undefined && mode === undefined) throw new HttpError(400, "Rien à modifier.");
  try {
    await setProvider(provider, { enabled, mode });
  } catch (e) {
    throw new HttpError(400, e instanceof Error ? e.message : "Modification impossible.");
  }
  await adminAudit(admin, "payment_provider_updated", { provider, enabled, mode });
  return NextResponse.json({ ok: true });
});
