import Link from "next/link";
import { PLANS, PAID_PLANS, fmtKz, TOPUP } from "@/lib/plans";

export function Pricing({ cta = "/register" }: { cta?: string }) {
  return (
    <div>
      <div className="grid gap-5 md:grid-cols-3">
        {PAID_PLANS.map((id) => {
          const p = PLANS[id];
          return (
            <div key={id} className={`card relative p-6 ${p.highlight ? "border-brand-500/70 shadow-2xl shadow-brand-600/20" : ""}`}>
              {p.highlight && <span className="badge absolute -top-3 left-6 bg-gradient-to-r from-brand-600 to-accent-500 text-white">Mais popular</span>}
              <h3 className="text-lg font-semibold text-white">{p.name}</h3>
              <p className="mt-3"><span className="text-3xl font-bold text-white">{fmtKz(p.priceKz)}</span><span className="text-slate-400"> / mês</span></p>
              <p className="mt-1 text-sm text-slate-400">≈ {Math.round(p.monthlyCredits / 10)} vídeos de 5 s</p>
              <ul className="mt-5 space-y-2 text-sm">
                {p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-accent-400">✓</span>{f}</li>)}
              </ul>
              <Link href={cta} className={`${p.highlight ? "btn-primary" : "btn-ghost"} mt-6 w-full`}>Escolher {p.name}</Link>
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-sm text-slate-400">
        Recarga avulsa: {TOPUP.credits} créditos por {fmtKz(TOPUP.priceKz)} · Pagamento por <b className="text-slate-200">Multicaixa Express</b>, referência ou transferência bancária
      </p>
    </div>
  );
}
