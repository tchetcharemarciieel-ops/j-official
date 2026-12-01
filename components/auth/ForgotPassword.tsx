"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Step = "email" | "code" | "password" | "done";
const STEPS: { id: Step; label: string; icon: typeof Mail }[] = [
  { id: "email", label: "E-mail", icon: Mail },
  { id: "code", label: "Code", icon: ShieldCheck },
  { id: "password", label: "Mot de passe", icon: KeyRound },
];

async function post<T>(url: string, data: unknown): Promise<{ ok: boolean; body: T & { error?: string; details?: string[] } }> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
    const body = (await res.json().catch(() => ({}))) as T & { error?: string; details?: string[] };
    return { ok: res.ok, body };
  } catch {
    return { ok: false, body: { error: "Impossible de joindre le serveur. Vérifiez votre connexion Internet puis réessayez." } as T & { error?: string } };
  }
}
const msg = (b: { error?: string; details?: string[] }, fallback: string) => b.details?.[0]?.split(" : ").pop() ?? b.error ?? fallback;
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/** Force du mot de passe (indicatif) : longueur et variété des caractères. */
function strength(p: string) {
  let n = 0;
  if (p.length >= 8) n++;
  if (p.length >= 12) n++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) n++;
  if (/\d/.test(p)) n++;
  if (/[^A-Za-z0-9]/.test(p)) n++;
  return Math.min(4, n);
}

/** Mot de passe oublié : e-mail, code à 6 chiffres reçu par e-mail (valable 5 minutes), puis nouveau mot de passe. */
export function ForgotPassword() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [left, setLeft] = useState(0);
  const [total, setTotal] = useState(300);
  const endAt = useRef(0);
  const codeRef = useRef<HTMLInputElement>(null);

  // Compte à rebours du code (5 minutes).
  useEffect(() => {
    if (step !== "code") return;
    const tick = () => setLeft(Math.max(0, Math.round((endAt.current - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [step]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    const r = await post<{ expiresInSeconds?: number }>("/api/auth/forgot", { email });
    setLoading(false);
    if (!r.ok) return setError(msg(r.body, "Envoi impossible."));
    const secs = r.body.expiresInSeconds ?? 300;
    setTotal(secs);
    endAt.current = Date.now() + secs * 1000;
    setCode("");
    setStep("code");
    setInfo("Si un compte existe pour cette adresse, un code vient d'être envoyé par e-mail.");
    setTimeout(() => codeRef.current?.focus(), 50);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    const r = await post<{ token?: string }>("/api/auth/forgot/verify", { email, code });
    setLoading(false);
    if (!r.ok || !r.body.token) return setError(msg(r.body, "Vérification impossible."));
    setToken(r.body.token);
    setStep("password");
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Le mot de passe doit contenir au moins 8 caractères.");
    if (password !== confirm) return setError("Les deux mots de passe ne sont pas identiques.");
    setLoading(true);
    const r = await post("/api/auth/forgot/reset", { email, token, password });
    setLoading(false);
    if (!r.ok) {
      const m = msg(r.body, "Réinitialisation impossible.");
      setError(m);
      if (/expir|Recommencez/i.test(m)) setTimeout(() => (setStep("email"), setToken(""), setPassword(""), setConfirm("")), 2500);
      return;
    }
    setStep("done");
    setTimeout(() => router.replace("/connexion?info=mdp"), 2500);
  }

  const expired = step === "code" && left === 0;
  const s = strength(password);
  const idx = STEPS.findIndex((x) => x.id === step);

  return (
    <div className="space-y-5">
      {step !== "done" && (
        <ol className="flex items-center justify-between gap-2" aria-label="Étapes">
          {STEPS.map((x, i) => {
            const on = i === idx;
            const past = i < idx;
            return (
              <li key={x.id} className="flex flex-1 items-center gap-2" aria-current={on ? "step" : undefined}>
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs transition-colors ${past ? "bg-emerald-600 text-white" : on ? "bg-blue-600 text-white shadow-md shadow-blue-600/30" : "bg-slate-200 text-slate-500"}`}>
                  {past ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <x.icon className="h-4 w-4" aria-hidden />}
                </span>
                <span className={`hidden text-xs sm:inline ${on ? "font-semibold text-slate-900" : "text-slate-500"}`}>{x.label}</span>
                {i < STEPS.length - 1 && <span className={`h-0.5 flex-1 rounded ${past ? "bg-emerald-500" : "bg-slate-200"}`} aria-hidden />}
              </li>
            );
          })}
        </ol>
      )}

      {step === "email" && (
        <form onSubmit={send} className="space-y-4" noValidate>
          <div>
            <label className="label" htmlFor="fp-email">Adresse e-mail de votre compte</label>
            <input id="fp-email" type="email" className="input" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" />
          </div>
          <button className="btn btn-primary w-full" disabled={loading || !email.includes("@")}>{loading && <span className="spinner" />}Envoyer le code</button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={verify} className="space-y-4">
          <p className="text-sm text-slate-700">Saisissez le code à 6 chiffres envoyé à <strong className="break-all">{email}</strong>.</p>
          <input ref={codeRef} id="fp-code" aria-label="Code à 6 chiffres" className="input text-center font-mono text-3xl tracking-[0.5em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} disabled={expired} placeholder="······" />
          <div aria-live="polite">
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full transition-all duration-500 ${left < 60 ? "bg-amber-500" : "bg-blue-600"}`} style={{ width: `${(left / total) * 100}%` }} /></div>
            <p className={`mt-1.5 text-center text-sm ${expired ? "font-medium text-red-600" : "text-slate-600"}`}>{expired ? "Le code a expiré." : <>Le code expire dans <strong className="tabular-nums">{mmss(left)}</strong></>}</p>
          </div>
          <button className="btn btn-primary w-full" disabled={loading || code.length !== 6 || expired}>{loading && <span className="spinner" />}Vérifier le code</button>
          <button type="button" className="btn btn-ghost w-full" onClick={() => send()} disabled={loading || !expired}>
            {expired ? "Recevoir un nouveau code" : "Nouveau code possible après expiration"}
          </button>
          <p className="text-center text-xs text-slate-500">Pensez à regarder dans les courriers indésirables. 3 codes au maximum par heure.</p>
          <p className="text-center text-sm text-slate-600">Mauvaise adresse ? <button type="button" className="text-blue-700" onClick={() => (setStep("email"), setError(""), setInfo(""))}>Modifier</button></p>
        </form>
      )}

      {step === "password" && (
        <form onSubmit={reset} className="space-y-4" noValidate>
          <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />Code vérifié. Choisissez votre nouveau mot de passe.</p>
          <div>
            <label className="label" htmlFor="fp-pass">Nouveau mot de passe</label>
            <div className="relative">
              <input id="fp-pass" type={show ? "text" : "password"} className="input pr-11" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" onClick={() => setShow((v) => !v)} aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}>{show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}</button>
            </div>
            {password && (
              <div className="mt-2" aria-live="polite">
                <div className="flex gap-1">{[1, 2, 3, 4].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full transition-colors ${n <= s ? (s <= 1 ? "bg-red-500" : s === 2 ? "bg-amber-500" : "bg-emerald-500") : "bg-slate-200"}`} />)}</div>
                <p className="mt-1 text-xs text-slate-500">{s <= 1 ? "Faible" : s === 2 ? "Moyen" : s === 3 ? "Bon" : "Très bon"} · 8 caractères minimum</p>
              </div>
            )}
          </div>
          <div>
            <label className="label" htmlFor="fp-confirm">Confirmer le mot de passe</label>
            <input id="fp-confirm" type={show ? "text" : "password"} className="input" required minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            {confirm && confirm !== password && <p className="mt-1 text-xs text-red-600">Les mots de passe ne correspondent pas.</p>}
          </div>
          <button className="btn btn-primary w-full" disabled={loading || password.length < 8 || password !== confirm}>{loading && <span className="spinner" />}Enregistrer le nouveau mot de passe</button>
        </form>
      )}

      {step === "done" && (
        <div className="space-y-3 py-4 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-600"><CheckCircle2 className="h-8 w-8" aria-hidden /></span>
          <p className="text-lg font-semibold text-slate-900">Mot de passe modifié</p>
          <p className="text-sm text-slate-600">Vous pouvez maintenant vous connecter avec votre nouveau mot de passe. Redirection…</p>
          <Link href="/connexion?info=mdp" className="btn btn-primary">Me connecter</Link>
        </div>
      )}

      {error && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700">{error}</p>}
      {info && step === "code" && !error && <p role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800">{info}</p>}
      {step !== "done" && <p className="text-center text-sm"><Link href="/connexion" className="text-slate-600 hover:text-slate-900">Retour à la connexion</Link></p>}
    </div>
  );
}
