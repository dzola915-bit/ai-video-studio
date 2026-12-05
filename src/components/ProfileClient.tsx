"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./api";

export function ProfileClient({ name, phone, email, marketing }: { name: string; phone: string; email: string; marketing: boolean }) {
  const router = useRouter();
  const [msg, setMsg] = useState<[string, boolean] | null>(null);
  const done = (t: string, ok = true) => setMsg([t, ok]);

  return (
    <div className="space-y-6">
      {msg && <p className={`rounded-lg px-3 py-2 text-sm ${msg[1] ? "bg-emerald-500/10 text-emerald-300" : "bg-red-500/10 text-red-300"}`}>{msg[0]}</p>}
      <form className="card space-y-4 p-6" onSubmit={async (e) => {
        e.preventDefault(); const f = new FormData(e.currentTarget);
        try { await api("/api/me", { method: "PATCH", json: { name: f.get("name"), phone: f.get("phone"), marketingConsent: f.get("marketing") === "on" } }); done("Profil mis à jour"); router.refresh(); }
        catch (e) { done((e as Error).message, false); }
      }}>
        <h2 className="font-semibold text-white">Informations</h2>
        <div><label className="label">Email</label><input value={email} disabled className="input opacity-60" /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Nom</label><input name="name" defaultValue={name} className="input" /></div>
          <div><label className="label">Téléphone</label><input name="phone" defaultValue={phone} className="input" /></div>
        </div>
        <label className="flex gap-2 text-sm text-slate-300"><input type="checkbox" name="marketing" defaultChecked={marketing} /> Recevoir les nouveautés et promotions</label>
        <button className="btn-primary">Enregistrer</button>
      </form>

      <form className="card space-y-4 p-6" onSubmit={async (e) => {
        e.preventDefault(); const f = new FormData(e.currentTarget);
        try { await api("/api/me/password", { method: "POST", json: { current: f.get("current"), next: f.get("next") } }); done("Mot de passe modifié ; les autres sessions ont été déconnectées"); (e.target as HTMLFormElement).reset(); }
        catch (e) { done((e as Error).message, false); }
      }}>
        <h2 className="font-semibold text-white">Sécurité</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Mot de passe actuel</label><input name="current" type="password" required className="input" autoComplete="current-password" /></div>
          <div><label className="label">Nouveau mot de passe</label><input name="next" type="password" required minLength={8} className="input" autoComplete="new-password" /></div>
        </div>
        <button className="btn-ghost">Changer le mot de passe</button>
      </form>

      <div className="card space-y-4 p-6">
        <h2 className="font-semibold text-white">Mes données (RGPD)</h2>
        <p className="text-sm text-slate-400">Vous pouvez télécharger toutes vos données ou supprimer définitivement votre compte, vos images et vos vidéos.</p>
        <div className="flex flex-wrap gap-3">
          <a href="/api/me/export" className="btn-ghost">⬇ Exporter mes données</a>
          <button className="btn-danger" onClick={async () => {
            const password = prompt("Pour supprimer DÉFINITIVEMENT le compte, saisissez votre mot de passe :");
            if (!password) return;
            try { await api("/api/me", { method: "DELETE", json: { password } }); router.push("/"); router.refresh(); }
            catch (e) { done((e as Error).message, false); }
          }}>Supprimer mon compte</button>
        </div>
      </div>
    </div>
  );
}
