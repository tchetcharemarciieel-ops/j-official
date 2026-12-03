import { NextResponse } from "next/server";
import { assertSameOrigin, route } from "@/lib/api";
import { HttpError } from "@/lib/access";
import { printInfo, publicPrintShop, submitPrint } from "@/lib/print/public";
import { clientIp, limited } from "@/lib/venue/public";

type Ctx = { params: Promise<{ slug: string }> };

/** Informations publiques de l'imprimerie (nom, couleur, options proposées). */
export const GET = route(async (req, { params }: Ctx) => {
  const ctx = await publicPrintShop((await params).slug, new URL(req.url).searchParams.get("apercu") === "1");
  return NextResponse.json(await printInfo(ctx));
});

/** Envoi d'un fichier par un client (formulaire multipart) : renvoie le n° de travail et le jeton de suivi. */
export const POST = route(async (req, { params }: Ctx) => {
  assertSameOrigin(req);
  const t0 = Date.now();
  const { slug } = await params;
  const ip = clientIp(req);
  if (limited(`print:${ip}`, 6) || limited(`print-shop:${slug}`, 60)) throw new HttpError(429, "Trop d'envois : réessayez dans une minute.");
  const form = await req.formData().catch(() => null);
  const ctx = await publicPrintShop(slug, form?.get("apercu") === "1");
  const file = form?.get("fichier");
  if (!form || !(file instanceof File)) throw new HttpError(400, "Choisissez le fichier à imprimer.");
  const fields = Object.fromEntries([...form.entries()].filter(([k, v]) => typeof v === "string" && k !== "apercu"));
  const t1 = Date.now();
  const r = await submitPrint(ctx, fields, file);
  // Durées (ms) pour repérer un envoi lent dans les journaux : lecture du formulaire, puis enregistrement.
  console.info(`[print] envoi ok ${Math.round(file.size / 1024)} Ko : lecture ${t1 - t0} ms, enregistrement ${Date.now() - t1} ms`);
  return NextResponse.json({ ok: true, reference: r.reference, token: r.token });
});
