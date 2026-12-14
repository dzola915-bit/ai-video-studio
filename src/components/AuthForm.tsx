"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "./api";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [err, setErr] = useState(sp.get("verify") === "invalid" ? "Lien de confirmation invalide ou expiré." : "");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr(""); setLoading(true);
    const f = new FormData(e.currentTarget);
    try {
      if (mode === "register") {
        await api("/api/auth/register", { method: "POST", json: {
          name: f.get("name"), email: f.get("email"), phone: f.get("phone"), password: f.get("password"),
          acceptTerms: f.get("terms") === "on", marketing: f.get("marketing") === "on", ref: sp.get("ref") } });
        router.push("/app?welcome=1");
      } else {
        const r = await api("/api/auth/login", { method: "POST", json: { email: f.get("email"), password: f.get("password") } });
        const next = sp.get("next");
        router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : r.role === "ADMIN" ? "/admin" : "/app");
      }
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="card w-full max-w-md space-y-4 p-7">
      <h1 className="text-2xl font-bold text-white">{mode === "login" ? "Connexion" : "Créer un compte gratuit"}</h1>
      {mode === "register" && <p className="text-sm text-slate-400">20 crédits offerts pour tester.</p>}
      {mode === "register" && <div><label className="label">Nom</label><input name="name" required className="input" autoComplete="name" /></div>}
      <div><label className="label">Email</label><input name="email" type="email" required className="input" autoComplete="email" /></div>
      {mode === "register" && <div><label className="label">Téléphone (facultatif)</label><input name="phone" className="input" placeholder="06 12 34 56 78" autoComplete="tel" /></div>}
      <div><label className="label">Mot de passe</label><input name="password" type="password" required minLength={mode === "register" ? 8 : 1} className="input" autoComplete={mode === "login" ? "current-password" : "new-password"} /></div>
      {mode === "register" && (
        <div className="space-y-2 text-sm text-slate-400">
          <label className="flex gap-2"><input type="checkbox" name="terms" required className="mt-1" /> <span>J'accepte les <Link href="/legal/conditions" className="text-brand-400 underline">conditions</Link> et la <Link href="/legal/confidentialite" className="text-brand-400 underline">politique de confidentialité</Link>.</span></label>
          <label className="flex gap-2"><input type="checkbox" name="marketing" className="mt-1" /> <span>Je souhaite recevoir les nouveautés et promotions (facultatif).</span></label>
        </div>
      )}
      {err && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
      <button disabled={loading} className="btn-primary w-full">{loading ? "Patientez…" : mode === "login" ? "Se connecter" : "Créer mon compte"}</button>
      <p className="text-center text-sm text-slate-400">
        {mode === "login" ? <>Pas encore de compte ? <Link href="/register" className="text-brand-400">S'inscrire</Link></> : <>Déjà un compte ? <Link href="/login" className="text-brand-400">Connexion</Link></>}
      </p>
    </form>
  );
}
