import { prisma } from "@/lib/db";
import { PLANS, fmtEur, type PlanId } from "@/lib/plans";
import { providerOverview } from "@/lib/providers";
import { orderLabel, availableMethods } from "@/lib/payments";
import { StatusBadge } from "@/components/StatusBadge";
import { UserActions, OrderAdminActions, RefundButton } from "@/components/AdminActions";

const DAY = 86_400_000;

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return <div className="card p-5"><p className="text-xs uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 text-2xl font-bold text-white">{value}</p>{sub && <p className="text-xs text-slate-500">{sub}</p>}</div>;
}

export default async function Admin({ searchParams }: { searchParams: { q?: string } }) {
  const since30 = new Date(Date.now() - 30 * DAY);
  const q = searchParams.q?.trim();
  const eurPerUsd = Number(process.env.EUR_PER_USD ?? 0.92);
  const [usersTotal, users30, byPlan, rev30, revAll, cost30, gensByStatus, pending, users, gens, errors, emailsFailed] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: since30 } } }),
    prisma.user.groupBy({ by: ["plan"], _count: true, where: { plan: { not: "FREE" } } }),
    prisma.paymentOrder.aggregate({ where: { status: "PAID", paidAt: { gte: since30 } }, _sum: { amountEur: true } }),
    prisma.paymentOrder.aggregate({ where: { status: "PAID" }, _sum: { amountEur: true } }),
    prisma.generation.aggregate({ where: { createdAt: { gte: since30 }, status: "SUCCEEDED" }, _sum: { providerCostUsd: true } }),
    prisma.generation.groupBy({ by: ["status"], _count: true, where: { createdAt: { gte: since30 } } }),
    prisma.paymentOrder.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, include: { user: { select: { email: true, phone: true } } } }),
    prisma.user.findMany({
      where: q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : undefined,
      orderBy: { createdAt: "desc" }, take: 50,
      include: { _count: { select: { generations: true } } },
    }),
    prisma.generation.findMany({ orderBy: { createdAt: "desc" }, take: 30, include: { user: { select: { email: true } } } }),
    prisma.errorLog.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.emailLog.count({ where: { status: "FAILED", createdAt: { gte: since30 } } }),
  ]);
  const mrr = byPlan.reduce((s, p) => s + PLANS[p.plan as PlanId].priceEur * p._count, 0);
  const subs = byPlan.reduce((s, p) => s + p._count, 0);
  const st = Object.fromEntries(gensByStatus.map((g) => [g.status, g._count]));
  const totalGens = Object.values(st).reduce((a, b) => a + b, 0);
  const costUsd = cost30._sum.providerCostUsd ?? 0;
  const revenue30 = rev30._sum.amountEur ?? 0;
  const margin = revenue30 ? Math.round((1 - (costUsd * eurPerUsd) / revenue30) * 100) : 0;

  return (
    <div className="space-y-12">
      <section>
        <h1 className="text-2xl font-bold text-white">Vue d'ensemble <span className="text-sm font-normal text-slate-500">(30 jours)</span></h1>
        <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Revenus 30 j" value={fmtEur(revenue30)} sub={`Total : ${fmtEur(revAll._sum.amountEur ?? 0)}`} />
          <Stat label="MRR estimé" value={fmtEur(mrr)} sub={`${subs} abonnés actifs`} />
          <Stat label="Coût API 30 j" value={`$${costUsd.toFixed(2)}`} sub={`≈ ${fmtEur(Math.round(costUsd * eurPerUsd * 100) / 100)} · marge ${margin} %`} />
          <Stat label="Utilisateurs" value={usersTotal} sub={`+${users30} en 30 j`} />
          <Stat label="Générations 30 j" value={totalGens} sub={`${st.SUCCEEDED ?? 0} ok · ${st.FAILED ?? 0} échecs`} />
          <Stat label="Taux de réussite" value={totalGens ? `${Math.round(((st.SUCCEEDED ?? 0) / totalGens) * 100)}%` : "—"} sub={`${(st.QUEUED ?? 0) + (st.PROCESSING ?? 0)} en cours`} />
          <Stat label="Paiements à confirmer" value={pending.filter((p) => p.provider === "manual").length} sub={`Moyens : ${availableMethods().join(", ") || "aucun"}`} />
          <Stat label="Emails en échec" value={emailsFailed} sub={process.env.RESEND_API_KEY ? "Resend actif" : "Mode console (sans Resend)"} />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {providerOverview().map((p) => (
            <div key={p.id} className="card flex items-center justify-between p-4 text-sm">
              <div><p className="text-white">{p.label}</p><p className="text-xs text-slate-500">≈ ${p.costPer5s.toFixed(2)} / vidéo 5 s</p></div>
              <span className={`badge ${p.configured ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-500/20 text-slate-400"}`}>{p.configured ? "Actif" : "Non configuré"}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="payments">
        <h2 className="text-xl font-semibold text-white">Paiements en attente</h2>
        <p className="text-sm text-slate-400">Vérifiez la réception du virement (code dans le libellé) puis confirmez.</p>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500"><tr>{["Code", "Client", "Produit", "Montant", "Moyen", "Référence", "Date", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-ink-700">
              {pending.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-slate-500">Aucun paiement en attente 🎉</td></tr>}
              {pending.map((o) => (
                <tr key={o.id}>
                  <td className="p-3 font-mono text-accent-400">{o.reference ?? "—"}</td>
                  <td className="p-3">{o.user.email}<div className="text-xs text-slate-500">{o.user.phone}</div></td>
                  <td className="p-3">{orderLabel(o)}</td>
                  <td className="p-3 font-semibold text-white">{fmtEur(o.amountEur)}</td>
                  <td className="p-3">{o.provider}</td>
                  <td className="p-3 text-xs">{o.proofNote ?? <span className="text-slate-600">—</span>}</td>
                  <td className="p-3 text-xs text-slate-400">{o.createdAt.toLocaleString("fr-FR")}</td>
                  <td className="p-3">{o.provider === "manual" && <OrderAdminActions id={o.id} label={`${fmtEur(o.amountEur)} (${o.user.email})`} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="users">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-white">Utilisateurs</h2>
          <form><input name="q" defaultValue={q} placeholder="Rechercher email, nom, téléphone…" className="input w-72" /></form>
        </div>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500"><tr>{["Utilisateur", "Plan", "Crédits", "Vidéos", "Statut", "Inscription", "Actions"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-ink-700">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3"><div className="text-white">{u.name} {u.role === "ADMIN" && <span className="badge bg-amber-500/20 text-amber-300">admin</span>}</div><div className="text-xs text-slate-500">{u.email} {!u.emailVerified && "· non vérifié"}</div></td>
                  <td className="p-3">{PLANS[u.plan as PlanId]?.name}{u.currentPeriodEnd && <div className="text-xs text-slate-500">jusqu'au {u.currentPeriodEnd.toLocaleDateString("fr-FR")}</div>}</td>
                  <td className="p-3 font-semibold">{u.credits}</td>
                  <td className="p-3">{u._count.generations}</td>
                  <td className="p-3"><StatusBadge status={u.status} />{u.suspendedReason && <div className="text-xs text-slate-500">{u.suspendedReason}</div>}</td>
                  <td className="p-3 text-xs text-slate-400">{u.createdAt.toLocaleDateString("fr-FR")}</td>
                  <td className="p-3"><UserActions id={u.id} status={u.status} email={u.email} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="generations">
        <h2 className="text-xl font-semibold text-white">Dernières générations</h2>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500"><tr>{["Date", "Utilisateur", "Mode", "Demande", "Fournisseur", "Crédits", "Coût", "Statut", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-ink-700">
              {gens.map((g) => (
                <tr key={g.id}>
                  <td className="p-3 text-xs text-slate-400">{g.createdAt.toLocaleString("fr-FR")}</td>
                  <td className="p-3 text-xs">{g.user.email}</td>
                  <td className="p-3 text-xs">{g.mode}</td>
                  <td className="max-w-xs truncate p-3 text-xs" title={g.prompt}>{g.prompt}</td>
                  <td className="p-3 text-xs">{g.provider ?? "—"}</td>
                  <td className="p-3">{g.creditsCost}{g.refunded && <span className="text-xs text-amber-300"> (remb.)</span>}</td>
                  <td className="p-3 text-xs">${g.providerCostUsd.toFixed(2)}</td>
                  <td className="p-3"><StatusBadge status={g.status} />{g.error && <div className="max-w-[200px] truncate text-xs text-red-300" title={g.error}>{g.error}</div>}</td>
                  <td className="p-3">{!g.refunded && (g.status === "SUCCEEDED" || g.status === "FAILED") && <RefundButton id={g.id} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="errors">
        <h2 className="text-xl font-semibold text-white">Erreurs techniques</h2>
        <div className="card mt-4 divide-y divide-ink-700 text-sm">
          {errors.length === 0 && <p className="p-6 text-center text-slate-500">Aucune erreur enregistrée ✅</p>}
          {errors.map((e) => (
            <details key={e.id} className="p-3">
              <summary className="cursor-pointer"><span className="badge mr-2 bg-red-500/20 text-red-300">{e.source}</span><span className="text-slate-300">{e.message.slice(0, 140)}</span><span className="ml-2 text-xs text-slate-500">{e.createdAt.toLocaleString("fr-FR")}</span></summary>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded bg-ink-900 p-3 text-xs text-slate-400">{e.message}{"\n"}{e.context}</pre>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
