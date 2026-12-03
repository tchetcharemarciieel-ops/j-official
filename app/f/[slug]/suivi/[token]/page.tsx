import type { Metadata } from "next";
import { PrintTrack } from "@/components/public/PrintTrack";

export const metadata: Metadata = { title: "Suivi de votre impression", robots: { index: false } };

type Props = { params: Promise<{ slug: string; token: string }>; searchParams: Promise<{ nouveau?: string; apercu?: string }> };

export default async function Page({ params, searchParams }: Props) {
  const { slug, token } = await params;
  const sp = await searchParams;
  return <PrintTrack slug={slug} token={token} fresh={sp.nouveau === "1"} demo={sp.apercu === "1"} />;
}
