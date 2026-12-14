import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { availableMethods, orderLabel } from "@/lib/payments";
import { PLANS, fmtEur, type PlanId } from "@/lib/plans";
import { BillingClient, OrderActions } from "@/components/BillingClient";
import { StatusBadge } from "@/components/StatusBadge";

export default async function Billing({ searchParams }: { searchParams: { paid?: string } }) {
  const user = (await getCurrentUser())!;
  const [orders, invoices, tx] = await Promise.all([
    prisma.paymentOrder.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.invoice.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.creditTransaction.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 15 }),
  ]);
  const plan = PLANS[user.plan as PlanId];
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <h1 className="text-2xl font-bold text-white">Abonnement et facturation</h1>
      {searchParams.paid && <p className="rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-300">Paiement reçu ! Vos crédits seront activés dans un instant.</p>}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-sm text-slate-400">Plan actuel</p>
          <p className="text-2xl font-bold text-white">{plan.name}</p>
          {user.currentPeriodEnd && <p className="text-sm text-slate-400">{user.cancelAtPeriodEnd ? "Actif jusqu'au" : "Prochain renouvellement"} : {user.currentPeriodEnd.toLocaleDateString("fr-FR")}{user.subscriptionStatus === "past_due" && <span className="ml-2 text-red-300">⚠️ Paiement en échec : mettez à jour votre carte</span>}</p>}
        </div>
        <div className="text-right"><p className="text-sm text-slate-400">Crédits</p><p className="text-3xl font-bold text-white">{user.credits}</p></div>
      </div>

      <BillingClient currentPlan={user.plan as PlanId} methods={availableMethods()} cancelAtPeriodEnd={user.cancelAtPeriodEnd} hasPeriod={!!user.currentPeriodEnd} stripeSub={!!user.stripeSubscriptionId} />

      {orders.length > 0 && (
        <section><h2 className="mb-3 text-lg font-semibold text-white">Commandes</h2>
          <div className="card divide-y divide-ink-700 text-sm">
            {orders.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="text-white">{orderLabel(o)} · {fmtEur(o.amountEur)}</p>
                  <p className="text-xs text-slate-500">{o.reference && `Réf. ${o.reference} · `}{o.createdAt.toLocaleDateString("fr-FR")}{o.proofNote && " · référence envoyée"}</p></div>
                <div className="flex items-center gap-4"><OrderActions id={o.id} status={o.status} hasProof={!!o.proofNote} /><StatusBadge status={o.status} /></div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section><h2 className="mb-3 text-lg font-semibold text-white">Reçus</h2>
        {invoices.length === 0 ? <p className="text-sm text-slate-500">Aucun reçu.</p> : (
          <div className="card divide-y divide-ink-700 text-sm">
            {invoices.map((i) => (
              <div key={i.id} className="flex items-center justify-between p-4">
                <div><p className="text-white">{i.number}</p><p className="text-xs text-slate-500">{i.description} · {i.createdAt.toLocaleDateString("fr-FR")}</p></div>
                <div className="flex items-center gap-4"><b className="text-white">{fmtEur(i.amountCents / 100)}</b>{i.hostedUrl ? <a href={i.pdfUrl ?? i.hostedUrl} target="_blank" rel="noopener" className="text-accent-400 hover:underline">Facture PDF</a> : <Link href={`/app/billing/receipt/${i.id}`} className="text-accent-400 hover:underline">Voir / imprimer</Link>}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section><h2 className="mb-3 text-lg font-semibold text-white">Mouvements de crédits</h2>
        <div className="card divide-y divide-ink-700 text-sm">
          {tx.map((t) => (
            <div key={t.id} className="flex justify-between p-3.5">
              <span className="text-slate-300">{({ SIGNUP_BONUS: "Bonus de bienvenue", SUBSCRIPTION: "Abonnement", RENEWAL: "Renouvellement", TOPUP: "Recharge", GENERATION: "Génération vidéo", REFUND: "Remboursement", ADMIN_ADJUST: "Ajustement" } as Record<string, string>)[t.reason] ?? t.reason}<span className="ml-2 text-xs text-slate-500">{t.createdAt.toLocaleString("fr-FR")}</span></span>
              <span className={t.amount > 0 ? "text-emerald-300" : "text-slate-300"}>{t.amount > 0 ? "+" : ""}{t.amount}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
