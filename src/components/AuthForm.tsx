"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "./api";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [err, setErr] = useState(sp.get("verify") === "invalid" ? "Link de confirmação inválido ou expirado." : "");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr(""); setLoading(true);
    const f = new FormData(e.currentTarget);
    try {
      if (mode === "register") {
        await api("/api/auth/register", { method: "POST", json: {
          name: f.get("name"), email: f.get("email"), phone: f.get("phone"), password: f.get("password"),
          acceptTerms: f.get("terms") === "on", marketing: f.get("marketing") === "on" } });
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
      <h1 className="text-2xl font-bold text-white">{mode === "login" ? "Entrar" : "Criar conta grátis"}</h1>
      {mode === "register" && <p className="text-sm text-slate-400">20 créditos oferecidos para testar.</p>}
      {mode === "register" && <div><label className="label">Nome</label><input name="name" required className="input" autoComplete="name" /></div>}
      <div><label className="label">Email</label><input name="email" type="email" required className="input" autoComplete="email" /></div>
      {mode === "register" && <div><label className="label">Telefone / WhatsApp (opcional)</label><input name="phone" className="input" placeholder="+244 9xx xxx xxx" autoComplete="tel" /></div>}
      <div><label className="label">Palavra-passe</label><input name="password" type="password" required minLength={mode === "register" ? 8 : 1} className="input" autoComplete={mode === "login" ? "current-password" : "new-password"} /></div>
      {mode === "register" && (
        <div className="space-y-2 text-sm text-slate-400">
          <label className="flex gap-2"><input type="checkbox" name="terms" required className="mt-1" /> <span>Aceito os <Link href="/legal/termos" className="text-brand-400 underline">termos</Link> e a <Link href="/legal/privacidade" className="text-brand-400 underline">política de privacidade</Link>.</span></label>
          <label className="flex gap-2"><input type="checkbox" name="marketing" className="mt-1" /> <span>Quero receber novidades e promoções (opcional).</span></label>
        </div>
      )}
      {err && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
      <button disabled={loading} className="btn-primary w-full">{loading ? "Aguarde…" : mode === "login" ? "Entrar" : "Criar a minha conta"}</button>
      <p className="text-center text-sm text-slate-400">
        {mode === "login" ? <>Ainda sem conta? <Link href="/register" className="text-brand-400">Registar</Link></> : <>Já tem conta? <Link href="/login" className="text-brand-400">Entrar</Link></>}
      </p>
    </form>
  );
}
