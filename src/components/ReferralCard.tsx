"use client";
import { useState } from "react";

export function ReferralCard({ link, invited, rewarded, bonus }: { link: string; invited: number; rewarded: number; bonus: number }) {
  const [copied, setCopied] = useState(false);
  const share = `Je crée mes vidéos produits avec l'IA ici, essai gratuit : ${link}`;
  return (
    <div className="card mt-6 border-brand-500/40 p-6">
      <h2 className="text-lg font-semibold text-white">🎁 Parrainage : {bonus} crédits pour vous, {bonus} pour votre ami</h2>
      <p className="mt-1 text-sm text-slate-400">Partagez votre lien. Quand la personne prend un abonnement, vous recevez chacun {bonus} crédits.</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input readOnly value={link} className="input flex-1" onFocus={(e) => e.currentTarget.select()} />
        <button className="btn-primary" onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
          {copied ? "✓ Copié" : "Copier le lien"}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <a className="btn-ghost" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(share)}`}>WhatsApp</a>
        <a className="btn-ghost" href={`mailto:?subject=${encodeURIComponent("Des vidéos produits avec l'IA")}&body=${encodeURIComponent(share)}`}>Email</a>
      </div>
      <p className="mt-4 text-sm text-slate-400">Invités : <b className="text-white">{invited}</b> · Abonnés grâce à vous : <b className="text-white">{rewarded}</b></p>
    </div>
  );
}
