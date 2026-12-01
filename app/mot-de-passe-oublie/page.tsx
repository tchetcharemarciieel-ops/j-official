import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { ForgotPassword } from "@/components/auth/ForgotPassword";
import { serverConfigured } from "@/lib/config";

export const metadata = { title: "Mot de passe oublié" };
export const dynamic = "force-dynamic";

export default function Page() {
  if (!serverConfigured()) redirect("/configuration");
  return (
    <AuthShell title="Mot de passe oublié" subtitle="Recevez un code à 6 chiffres par e-mail, puis choisissez un nouveau mot de passe.">
      <ForgotPassword />
    </AuthShell>
  );
}
