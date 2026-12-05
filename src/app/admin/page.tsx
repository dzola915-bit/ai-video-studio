import { prisma } from "@/lib/db";
import { PLANS, fmtKz, type PlanId } from "@/lib/plans";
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
  const usdToKz = Number(process.env.KZ_PER_USD ?? 920);
  const [usersTotal, users30, byPlan, rev30, revAll, cost30, gensByStatus, pending, users, gens, errors, emailsFailed] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: since30 } } }),
    prisma.user.groupBy({ by: ["plan"], _count: true, where: { plan: { not: "FREE" } } }),
    prisma.paymentOrder.aggregate({ where: { status: "PAID", paidAt: { gte: since30 } }, _sum: { amountKz: true } }),
    prisma.paymentOrder.aggregate({ where: { status: "PAID" }, _sum: { amountKz: true } }),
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
  const mrr = byPlan.reduce((s, p) => s + PLANS[p.plan as PlanId].priceKz * p._count, 0);
  const subs = byPlan.reduce((s, p) => s + p._count, 0);
  const st = Object.fromEntries(gensByStatus.map((g) => [g.status, g._count]));
  const totalGens = Object.values(st).reduce((a, b) => a + b, 0);
  const costUsd = cost30._sum.providerCostUsd ?? 0;
  const revenue30 = rev30._sum.amountKz ?? 0;
  const margin = revenue30 ? Math.round((1 - (costUsd * usdToKz) / revenue30) * 100) : 0;

  return (
    <div className="space-y-12">
      <section>
        <h1 className="text-2xl font-bold text-white">Visão geral <span className="text-sm font-normal text-slate-500">(30 dias)</span></h1>
        <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Receitas 30 d" value={fmtKz(revenue30)} sub={`Total: ${fmtKz(revAll._sum.amountKz ?? 0)}`} />
          <Stat label="MRR estimado" value={fmtKz(mrr)} sub={`${subs} subscritores ativos`} />
          <Stat label="Custo API 30 d" value={`$${costUsd.toFixed(2)}`} sub={`≈ ${fmtKz(Math.round(costUsd * usdToKz))} · margem ${margin}%`} />
          <Stat label="Utilizadores" value={usersTotal} sub={`+${users30} em 30 d`} />
          <Stat label="Gerações 30 d" value={totalGens} sub={`${st.SUCCEEDED ?? 0} ok · ${st.FAILED ?? 0} falhas`} />
          <Stat label="Taxa de sucesso" value={totalGens ? `${Math.round(((st.SUCCEEDED ?? 0) / totalGens) * 100)}%` : "—"} sub={`${(st.QUEUED ?? 0) + (st.PROCESSING ?? 0)} em curso`} />
          <Stat label="Pagamentos a confirmar" value={pending.filter((p) => p.provider === "manual").length} sub={`Métodos: ${availableMethods().join(", ") || "nenhum"}`} />
          <Stat label="Emails falhados" value={emailsFailed} sub={process.env.RESEND_API_KEY ? "Resend ativo" : "Modo consola (sem Resend)"} />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {providerOverview().map((p) => (
            <div key={p.id} className="card flex items-center justify-between p-4 text-sm">
              <div><p className="text-white">{p.label}</p><p className="text-xs text-slate-500">≈ ${p.costPer5s.toFixed(2)} / vídeo 5 s</p></div>
              <span className={`badge ${p.configured ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-500/20 text-slate-400"}`}>{p.configured ? "Ativo" : "Não configurado"}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="payments">
        <h2 className="text-xl font-semibold text-white">Pagamentos pendentes</h2>
        <p className="text-sm text-slate-400">Verifique a receção na conta bancária / Multicaixa Express (código no descritivo) e confirme.</p>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500"><tr>{["Código", "Cliente", "Produto", "Montante", "Método", "Comprovativo", "Data", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-ink-700">
              {pending.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-slate-500">Nenhum pagamento pendente 🎉</td></tr>}
              {pending.map((o) => (
                <tr key={o.id}>
                  <td className="p-3 font-mono text-accent-400">{o.reference ?? "—"}</td>
                  <td className="p-3">{o.user.email}<div className="text-xs text-slate-500">{o.user.phone}</div></td>
                  <td className="p-3">{orderLabel(o)}</td>
                  <td className="p-3 font-semibold text-white">{fmtKz(o.amountKz)}</td>
                  <td className="p-3">{o.provider}</td>
                  <td className="p-3 text-xs">{o.proofNote ?? <span className="text-slate-600">—</span>}</td>
                  <td className="p-3 text-xs text-slate-400">{o.createdAt.toLocaleString("pt-AO")}</td>
                  <td className="p-3">{o.provider === "manual" && <OrderAdminActions id={o.id} label={`${fmtKz(o.amountKz)} (${o.user.email})`} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="users">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-white">Utilizadores</h2>
          <form><input name="q" defaultValue={q} placeholder="Pesquisar email, nome, telefone…" className="input w-72" /></form>
        </div>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500"><tr>{["Utilizador", "Plano", "Créditos", "Vídeos", "Estado", "Registo", "Ações"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-ink-700">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3"><div className="text-white">{u.name} {u.role === "ADMIN" && <span className="badge bg-amber-500/20 text-amber-300">admin</span>}</div><div className="text-xs text-slate-500">{u.email} {!u.emailVerified && "· não verificado"}</div></td>
                  <td className="p-3">{PLANS[u.plan as PlanId]?.name}{u.currentPeriodEnd && <div className="text-xs text-slate-500">até {u.currentPeriodEnd.toLocaleDateString("pt-AO")}</div>}</td>
                  <td className="p-3 font-semibold">{u.credits}</td>
                  <td className="p-3">{u._count.generations}</td>
                  <td className="p-3"><StatusBadge status={u.status} />{u.suspendedReason && <div className="text-xs text-slate-500">{u.suspendedReason}</div>}</td>
                  <td className="p-3 text-xs text-slate-400">{u.createdAt.toLocaleDateString("pt-AO")}</td>
                  <td className="p-3"><UserActions id={u.id} status={u.status} email={u.email} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="generations">
        <h2 className="text-xl font-semibold text-white">Últimas gerações</h2>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500"><tr>{["Data", "Utilizador", "Modo", "Pedido", "Fornecedor", "Créditos", "Custo", "Estado", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-ink-700">
              {gens.map((g) => (
                <tr key={g.id}>
                  <td className="p-3 text-xs text-slate-400">{g.createdAt.toLocaleString("pt-AO")}</td>
                  <td className="p-3 text-xs">{g.user.email}</td>
                  <td className="p-3 text-xs">{g.mode}</td>
                  <td className="max-w-xs truncate p-3 text-xs" title={g.prompt}>{g.prompt}</td>
                  <td className="p-3 text-xs">{g.provider ?? "—"}</td>
                  <td className="p-3">{g.creditsCost}{g.refunded && <span className="text-xs text-amber-300"> (reemb.)</span>}</td>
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
        <h2 className="text-xl font-semibold text-white">Erros técnicos</h2>
        <div className="card mt-4 divide-y divide-ink-700 text-sm">
          {errors.length === 0 && <p className="p-6 text-center text-slate-500">Nenhum erro registado ✅</p>}
          {errors.map((e) => (
            <details key={e.id} className="p-3">
              <summary className="cursor-pointer"><span className="badge mr-2 bg-red-500/20 text-red-300">{e.source}</span><span className="text-slate-300">{e.message.slice(0, 140)}</span><span className="ml-2 text-xs text-slate-500">{e.createdAt.toLocaleString("pt-AO")}</span></summary>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded bg-ink-900 p-3 text-xs text-slate-400">{e.message}{"\n"}{e.context}</pre>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
