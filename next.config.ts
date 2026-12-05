import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
  // HTTPS obligatoire pendant un an pour ce domaine (le navigateur refuse ensuite toute version http).
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  // Politique de contenu : pas de plugins, pas d'intégration du site ailleurs, formulaires vers le site
  // ou la page de paiement SasPay uniquement, ressources forcées en https.
  { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self' https://pay.saspay.me; upgrade-insecure-requests" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      // Fichiers statiques lourds ou qui ne changent pas : gardés par le navigateur (le plus gros gain de fluidité au deuxième passage).
      { source: "/fonts/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/:dir(videos|vision|brand|formation)/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
      // Code de suivi des sites connectés : chargé par les sites des clients.
      { source: "/ms.js", headers: [{ key: "Cache-Control", value: "public, max-age=3600" }, { key: "Cross-Origin-Resource-Policy", value: "cross-origin" }] },
    ];
  },
};

export default nextConfig;
