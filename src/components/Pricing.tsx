import Link from "next/link";
import { PLANS, PAID_PLANS, fmtEur, TOPUP, pricePerVideo } from "@/lib/plans";

export function Pricing({ cta = "/register" }: { cta?: string }) {
  return (
    <div>
      <div className="grid gap-5 md:grid-cols-3">
        {PAID_PLANS.map((id) => {
          const p = PLANS[id];
          const saving = Math.round((1 - pricePerVideo(p) / pricePerVideo(PLANS.STARTER)) * 100);
          return (
            <div key={id} className={`card relative p-6 ${p.highlight ? "border-2 border-brand-500 bg-brand-500/[0.06] shadow-2xl shadow-brand-600/30 md:-my-4 md:py-10" : ""}`}>
              {p.highlight && <span className="badge absolute -top-3 left-6 bg-gradient-to-r from-brand-600 to-accent-500 px-3 py-1 text-white">⭐ Le plus choisi · meilleur rapport qualité-prix</span>}
              <h3 className="text-lg font-semibold text-white">{p.name}</h3>
              <p className="mt-3"><span className="text-3xl font-bold text-white">{fmtEur(p.priceEur)}</span><span className="text-slate-400"> / mois</span></p>
              <p className="mt-1 text-sm text-slate-400">≈ {Math.round(p.monthlyCredits / 10)} vidéos de 5 s · <b className="text-slate-200">{fmtEur(Math.round(pricePerVideo(p) * 100) / 100)}</b> la vidéo</p>
              {saving > 0 && <p className="mt-2 inline-block rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">−{saving} % par vidéo vs Starter</p>}
              <ul className="mt-5 space-y-2 text-sm">
                {p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-accent-400">✓</span>{f}</li>)}
              </ul>
              <Link href={cta} className={`${p.highlight ? "btn-primary" : "btn-ghost"} mt-6 w-full`}>Choisir {p.name}</Link>
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-sm text-slate-400">
        Recharge ponctuelle : {TOPUP.credits} crédits pour {fmtEur(TOPUP.priceEur)} · Paiement par <b className="text-slate-200">carte bancaire</b> ou virement
      </p>
    </div>
  );
}
