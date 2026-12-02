import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "@/components/Toaster";
import { PwaRegister } from "@/components/PwaRegister";
import { SITE_URL } from "@/lib/config";
import { getSite } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  keywords: ["logiciel de gestion", "Centrafrique", "Bangui", "RCA", "Afrique centrale", "FCFA", "gestion de stock", "gestion de restaurant", "logiciel sur mesure", "PME"],
  openGraph: { type: "website", locale: "fr_FR", siteName: "MiniSoft RCA" },
  title: { default: "MiniSoft RCA — Une phrase. Votre logiciel.", template: "%s · MiniSoft RCA" },
  description: "Décrivez vos besoins et obtenez un mini-logiciel de gestion adapté à votre activité : commandes, stocks, clients, factures. En français et en FCFA.",
  manifest: "/manifest.webmanifest",
  // Favicon pour Google : image carrée, multiple de 48 px, à une adresse stable et explorable (plus /favicon.ico à la racine).
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/brand/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/brand/favicon-96.png", sizes: "96x96", type: "image/png" },
      { url: "/brand/favicon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: "/brand/icon-180.png",
  },
  appleWebApp: { capable: true, title: "MiniSoft RCA", statusBarStyle: "default" },
};

/** Personnalisation (annonce, couleur) relue au plus toutes les 30 secondes. */
export const revalidate = 30;

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { branding, announcement } = await getSite();
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Calistoga&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-dvh">
        {/* Couleur principale réglée dans l'administration (valeur validée : #rrggbb). */}
        <style>{`:root{--brand:${/^#[0-9a-fA-F]{6}$/.test(branding.primaryColor) ? branding.primaryColor : "#2563eb"}}`}</style>
        {announcement.active && announcement.message && (
          <div role="status" className={`no-print px-4 py-2 text-center text-sm ${announcement.level === "maintenance" ? "bg-amber-100 text-amber-900" : "bg-slate-900 text-white"}`}>
            {announcement.level === "maintenance" && <strong>Maintenance : </strong>}
            {announcement.message}
          </div>
        )}
        <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] btn btn-primary">
          Aller au contenu
        </a>
        <Toaster>{children}</Toaster>
        <PwaRegister />
      </body>
    </html>
  );
}
