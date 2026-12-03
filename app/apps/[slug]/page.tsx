import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata, Viewport } from "next";
import { adminClient } from "@/lib/supabase/admin";
import { getProfile } from "@/lib/auth";
import { parseSpec, type Role } from "@/lib/spec";
import { serverConfigured } from "@/lib/config";
import { AppRuntime } from "@/components/runtime/AppRuntime";
import { effectivePerms, isSuspended, type MemberRow } from "@/lib/team";
import { LockedApp } from "@/components/LockedApp";
import { projectLocked } from "@/lib/unlock";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!serverConfigured() || !/^[a-z0-9-]{3,61}$/.test(slug)) return null;
  const { data } = await adminClient().from("projects").select("id,name,slug,status,published_spec,published_version,draft_spec,owner_id,created_at").eq("slug", slug).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await load(slug);
  if (!p?.published_spec && !p?.draft_spec) return { title: "Logiciel introuvable" };
  const spec = parseSpec(p.published_spec ?? p.draft_spec);
  return {
    title: { absolute: p.name },
    manifest: `/apps/${slug}/manifest.webmanifest`,
    robots: { index: false },
  } as Metadata;
}

/** Couleur de la barre du navigateur : la couleur du logiciel (exportée via viewport, comme le veut Next 16). */
export async function generateViewport({ params }: Props): Promise<Viewport> {
  const { slug } = await params;
  const p = await load(slug);
  const spec = p ? parseSpec(p.published_spec ?? p.draft_spec) : null;
  return spec?.ok ? { themeColor: spec.spec.theme.primary } : {};
}

function Notice({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-slate-50 p-6 text-slate-900">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">{text}</p>
        {children}
        <p className="mt-6 text-xs text-slate-600">Propulsé par <Link href="/" className="underline">MiniSoft RCA</Link></p>
      </div>
    </main>
  );
}

/** Logiciel publié : lien permanent, données réelles, accès réservé aux membres invités. */
export default async function PublishedApp({ params }: Props) {
  const { slug } = await params;
  const project = await load(slug);
  if (!project || (!project.published_spec && !project.draft_spec)) notFound();
  const profile = await getProfile();
  if (!profile) redirect(`/connexion?next=/apps/${slug}`);
  if (profile.suspended) redirect("/compte-suspendu");
  const db = adminClient();
  const { data: member } = await db.from("project_members").select("*").eq("project_id", project.id).eq("user_id", profile.id).maybeSingle();
  if (!member)
    return (
      <Notice title="Accès non autorisé" text={`Votre compte (${profile.email}) n'a pas été invité dans « ${project.name} ». Demandez une invitation au propriétaire du logiciel.`}>
        <form action="/auth/signout" method="post" className="mt-4">
          <button className="rounded-xl border border-slate-200 px-4 py-2 text-sm">Changer de compte</button>
        </form>
      </Notice>
    );
  if (isSuspended(member as MemberRow)) return <Notice title="Accès suspendu" text={`Votre accès à « ${project.name} » a été suspendu par votre responsable. Vos actions passées sont conservées ; contactez-le pour le réactiver.`} />;
  const role = member.role as Role;
  const perms = effectivePerms(member as MemberRow);
  if (await projectLocked(project as never)) {
    return (
      <main className="min-h-dvh bg-slate-50 p-3 sm:p-6">
        <LockedApp spec={(() => { const r = parseSpec(project.draft_spec ?? project.published_spec); return r.ok ? r.spec : null; })()} projectId={project.id} owner={role === "owner"} projectName={project.name} />
      </main>
    );
  }
  // Pas encore publié : le propriétaire et les administrateurs ouvrent l'aperçu (données de démonstration).
  if (!project.published_spec) {
    if (role !== "owner" && role !== "admin") return <Notice title="Logiciel pas encore publié" text={`« ${project.name} » n'est pas encore en ligne. Son propriétaire doit le publier pour que l'équipe puisse l'utiliser.`} />;
    const draft = parseSpec(project.draft_spec);
    if (!draft.ok) return <Notice title="Logiciel indisponible" text="La génération n'a pas abouti : ouvrez le projet pour la relancer."><Link href={`/projets/${project.id}`} className="mt-4 inline-block rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white">Ouvrir le projet</Link></Notice>;
    return (
      <>
        <div className="no-print flex flex-wrap items-center justify-center gap-3 bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
          <span>{draft.spec.module === "imprimerie" ? "Mode test : ce logiciel n'est pas encore publié. Vos essais sont séparés de vos vrais travaux." : "Aperçu : ce logiciel n'est pas encore publié. Les fiches saisies ici sont des données de démonstration, séparées des données réelles."}</span>
          <Link href={`/projets/${project.id}?onglet=publication`} className="rounded-lg bg-amber-900 px-3 py-1 text-xs font-semibold text-white">Publier mon logiciel</Link>
          <Link href={`/projets/${project.id}`} className="text-xs underline">Gérer le projet</Link>
        </div>
        <AppRuntime projectId={project.id} spec={draft.spec} mode="demo" role={role} perms={perms} slug={project.slug} />
      </>
    );
  }
  if (project.status === "suspended" && role !== "owner" && role !== "admin") return <Notice title="Logiciel suspendu" text="Ce logiciel a été suspendu. Vos données sont conservées ; contactez son propriétaire." />;
  const spec = parseSpec(project.published_spec);
  if (!spec.ok) return <Notice title="Logiciel indisponible" text="La version publiée est invalide. Le propriétaire doit la republier." />;
  await db.rpc("track_view", { pid: project.id });
  return (
    <>
      {project.status === "suspended" && <p className="no-print bg-red-600 px-4 py-2 text-center text-sm text-white">Publication suspendue : seuls le propriétaire et les administrateurs y ont accès.</p>}
      <AppRuntime projectId={project.id} spec={spec.spec} mode="live" role={role} perms={perms} slug={project.slug} />
    </>
  );
}
