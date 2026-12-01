import type { Metadata } from "next";
import { MiniPlayHost } from "@/components/miniplay/MiniPlayHost";

type Props = { params: Promise<{ slug: string; token: string }>; searchParams: Promise<{ demo?: string }> };

export const metadata: Metadata = { title: "MiniPlay", robots: { index: false, follow: false } };

/** MiniPlay Arcade : jeux accessibles depuis le suivi d'une commande (le lien secret de la commande en est la clé). */
export default async function Page({ params, searchParams }: Props) {
  const { slug, token } = await params;
  const sp = await searchParams;
  return <MiniPlayHost slug={slug} token={token} demo={sp.demo === "1"} />;
}
