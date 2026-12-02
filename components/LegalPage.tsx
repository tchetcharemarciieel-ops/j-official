import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export type LegalSection = { title: string; paragraphs?: React.ReactNode[]; bullets?: React.ReactNode[] };
/** Éditeur et responsable de publication (renseignés par le propriétaire du site). */
export const LEGAL_EDITOR = { name: "Bao Bracy", city: "Bangui", country: "République centrafricaine", email: "minisoltrca@gmail.com" } as const;
export const LEGAL_UPDATED = "2 décembre 2026";
export const LEGAL_LINKS = [
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/confidentialite", label: "Confidentialité et cookies" },
  { href: "/conditions", label: "Conditions d'utilisation" },
];

/** Mise en page commune des pages d'informations légales. */
export async function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: LegalSection[] }) {
  return (
    <div className="bg-white">
      <SiteHeader />
      <main id="contenu" className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <nav aria-label="Informations légales" className="mb-8 flex flex-wrap gap-2 text-sm">
          {LEGAL_LINKS.map((l) => <Link key={l.href} href={l.href} className={`rounded-full border px-3 py-1.5 ${l.label === title ? "border-blue-600 bg-blue-50 font-semibold text-blue-800" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>{l.label}</Link>)}
        </nav>
        <h1 className="font-landing text-3xl text-slate-900 sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">Dernière mise à jour : {LEGAL_UPDATED}</p>
        <p className="mt-6 text-base leading-relaxed text-slate-700">{intro}</p>
        <div className="mt-10 space-y-9">
          {sections.map((s, i) => (
            <section key={s.title} aria-labelledby={`l${i}`}>
              <h2 id={`l${i}`} className="text-xl font-semibold text-slate-900">{i + 1}. {s.title}</h2>
              {s.paragraphs?.map((p, k) => <p key={k} className="mt-3 text-sm leading-relaxed text-slate-700 sm:text-base">{p}</p>)}
              {s.bullets && <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700 sm:text-base">{s.bullets.map((b, k) => <li key={k}>{b}</li>)}</ul>}
            </section>
          ))}
        </div>
        <p className="mt-12 rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">Ces informations décrivent le fonctionnement réel du service. Pour toute question ou demande, utilisez le contact indiqué dans les mentions légales.</p>
      </main>
      <SiteFooter />
    </div>
  );
}
