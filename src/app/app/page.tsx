import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PLANS, MODES, MODE_IDS, type PlanId } from "@/lib/plans";
import { VideoCard } from "@/components/VideoCard";
import { VerifyBanner } from "@/components/VerifyBanner";

export default async function Dashboard() {
  const user = (await getCurrentUser())!;
  const [recent, total, done] = await Promise.all([
    prisma.generation.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 3 }),
    prisma.generation.count({ where: { userId: user.id } }),
    prisma.generation.count({ where: { userId: user.id, status: "SUCCEEDED" } }),
  ]);
  const plan = PLANS[user.plan as PlanId];
  return (
    <div className="mx-auto max-w-6xl">
      {!user.emailVerified && <VerifyBanner />}
      <h1 className="text-2xl font-bold text-white md:text-3xl">Bonjour {user.name?.split(" ")[0] ?? ""} 👋</h1>
      <p className="text-slate-400">Que créons-nous aujourd'hui ?</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="card p-5"><p className="text-sm text-slate-400">Crédits disponibles</p><p className="mt-1 text-3xl font-bold text-white">{user.credits}</p></div>
        <div className="card p-5"><p className="text-sm text-slate-400">Plan</p><p className="mt-1 text-3xl font-bold text-white">{plan.name}</p>
          {user.currentPeriodEnd && <p className="text-xs text-slate-500">{user.cancelAtPeriodEnd ? "Se termine" : "Renouvellement"} le {user.currentPeriodEnd.toLocaleDateString("fr-FR")}</p>}</div>
        <div className="card p-5"><p className="text-sm text-slate-400">Vidéos créées</p><p className="mt-1 text-3xl font-bold text-white">{done}<span className="text-base text-slate-500"> / {total}</span></p></div>
      </div>

      <h2 className="mt-10 text-lg font-semibold text-white">Démarrage rapide</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {MODE_IDS.map((m) => (
          <Link key={m} href={`/app/create?mode=${m}`} className="card p-4 transition hover:-translate-y-0.5 hover:border-brand-500/60">
            <div className="text-2xl">{MODES[m].icon}</div><p className="mt-2 text-sm font-medium text-white">{MODES[m].label}</p>
          </Link>
        ))}
      </div>

      <div className="mt-10 flex items-center justify-between"><h2 className="text-lg font-semibold text-white">Créations récentes</h2><Link href="/app/history" className="text-sm text-brand-400">Tout voir →</Link></div>
      {recent.length === 0 ? (
        <div className="card mt-4 p-10 text-center text-slate-400">Pas encore de vidéo. <Link href="/app/create" className="text-brand-400">Créez la première →</Link></div>
      ) : (
        <div className="mt-4 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {recent.map((g) => <VideoCard key={g.id} g={{ ...g, createdAt: g.createdAt.toISOString() }} />)}
        </div>
      )}
    </div>
  );
}
