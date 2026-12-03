import { NextResponse } from "next/server";
import { assertSameOrigin, route } from "@/lib/api";
import { HttpError } from "@/lib/access";
import { printInfo, publicPrintShop, submitPrint } from "@/lib/print/public";
import { clientIp, limited } from "@/lib/venue/public";

type Ctx = { params: Promise<{ slug: string }> };

/** Informations publiques de l'imprimerie (nom, couleur, options proposées). */
export const GET = route(async (_req, { params }: Ctx) => {
  const ctx = await publicPrintShop((await params).slug);
  return NextResponse.json(printInfo(ctx));
});

/** Envoi d'un fichier par un client (formulaire multipart) : renvoie le n° de travail et le jeton de suivi. */
export const POST = route(async (req, { params }: Ctx) => {
  assertSameOrigin(req);
  const { slug } = await params;
  const ip = clientIp(req);
  if (limited(`print:${ip}`, 6) || limited(`print-shop:${slug}`, 60)) throw new HttpError(429, "Trop d'envois : réessayez dans une minute.");
  const ctx = await publicPrintShop(slug);
  const form = await req.formData().catch(() => null);
  const file = form?.get("fichier");
  if (!form || !(file instanceof File)) throw new HttpError(400, "Choisissez le fichier à imprimer.");
  const fields = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string"));
  const r = await submitPrint(ctx, fields, file);
  return NextResponse.json({ ok: true, reference: r.reference, token: r.token });
});
