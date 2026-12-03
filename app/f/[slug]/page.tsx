import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintUpload } from "@/components/public/PrintUpload";
import { HttpError } from "@/lib/access";
import { printInfo, publicPrintShop } from "@/lib/print/public";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Envoyer un fichier à imprimer", robots: { index: false } };

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ apercu?: string }> };

/** Page ouverte par le QR code de l'imprimerie : le client envoie son fichier et choisit ses options. */
export default async function Page({ params, searchParams }: Props) {
  const { slug } = await params;
  const demo = (await searchParams).apercu === "1";
  try {
    const info = await printInfo(await publicPrintShop(slug, demo));
    return <PrintUpload slug={slug} info={info} />;
  } catch (e) {
    if (e instanceof HttpError && (e.status === 423 || e.status === 403)) {
      return <main className="mx-auto max-w-md p-6 text-center"><h1 className="text-xl font-bold text-slate-900">{e.status === 403 ? "Test réservé au propriétaire" : "Réception fermée"}</h1><p className="mt-2 text-sm text-slate-600">{e.message}</p></main>;
    }
    notFound();
  }
}
