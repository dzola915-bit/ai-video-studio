import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { availableMethods, orderLabel } from "@/lib/payments";
import { PLANS, fmtKz, type PlanId } from "@/lib/plans";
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
      <h1 className="text-2xl font-bold text-white">Plano e faturação</h1>
      {searchParams.paid && <p className="rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-300">Pagamento recebido! Os créditos serão ativados em instantes.</p>}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-sm text-slate-400">Plano atual</p>
          <p className="text-2xl font-bold text-white">{plan.name}</p>
          {user.currentPeriodEnd && <p className="text-sm text-slate-400">{user.cancelAtPeriodEnd ? "Ativo até" : "Próxima renovação"} : {user.currentPeriodEnd.toLocaleDateString("pt-AO")}</p>}
        </div>
        <div className="text-right"><p className="text-sm text-slate-400">Créditos</p><p className="text-3xl font-bold text-white">{user.credits}</p></div>
      </div>

      <BillingClient currentPlan={user.plan as PlanId} methods={availableMethods()} cancelAtPeriodEnd={user.cancelAtPeriodEnd} hasPeriod={!!user.currentPeriodEnd} />

      {orders.length > 0 && (
        <section><h2 className="mb-3 text-lg font-semibold text-white">Encomendas</h2>
          <div className="card divide-y divide-ink-700 text-sm">
            {orders.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="text-white">{orderLabel(o)} · {fmtKz(o.amountKz)}</p>
                  <p className="text-xs text-slate-500">{o.reference && `Ref. ${o.entity ? `${o.entity} / ` : ""}${o.reference} · `}{o.createdAt.toLocaleDateString("pt-AO")}{o.proofNote && " · comprovativo enviado"}</p></div>
                <div className="flex items-center gap-4"><OrderActions id={o.id} status={o.status} hasProof={!!o.proofNote} /><StatusBadge status={o.status} /></div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section><h2 className="mb-3 text-lg font-semibold text-white">Recibos</h2>
        {invoices.length === 0 ? <p className="text-sm text-slate-500">Nenhum recibo.</p> : (
          <div className="card divide-y divide-ink-700 text-sm">
            {invoices.map((i) => (
              <div key={i.id} className="flex items-center justify-between p-4">
                <div><p className="text-white">{i.number}</p><p className="text-xs text-slate-500">{i.description} · {i.createdAt.toLocaleDateString("pt-AO")}</p></div>
                <div className="flex items-center gap-4"><b className="text-white">{fmtKz(i.amountCents / 100)}</b><Link href={`/app/billing/receipt/${i.id}`} className="text-accent-400 hover:underline">Ver / imprimir</Link></div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section><h2 className="mb-3 text-lg font-semibold text-white">Movimentos de créditos</h2>
        <div className="card divide-y divide-ink-700 text-sm">
          {tx.map((t) => (
            <div key={t.id} className="flex justify-between p-3.5">
              <span className="text-slate-300">{({ SIGNUP_BONUS: "Bónus de boas-vindas", SUBSCRIPTION: "Subscrição", RENEWAL: "Renovação", TOPUP: "Recarga", GENERATION: "Geração de vídeo", REFUND: "Reembolso", ADMIN_ADJUST: "Ajuste" } as Record<string, string>)[t.reason] ?? t.reason}<span className="ml-2 text-xs text-slate-500">{t.createdAt.toLocaleString("pt-AO")}</span></span>
              <span className={t.amount > 0 ? "text-emerald-300" : "text-slate-300"}>{t.amount > 0 ? "+" : ""}{t.amount}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
