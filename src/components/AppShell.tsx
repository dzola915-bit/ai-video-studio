import Link from "next/link";
import type { User } from "@prisma/client";
import { Logo } from "./Logo";
import { LogoutButton } from "./LogoutButton";
import { PLANS, type PlanId } from "@/lib/plans";

const NAV = [
  ["/app", "🏠", "Accueil"], ["/app/create", "✨", "Créer"], ["/app/history", "🎞️", "Vidéos"],
  ["/app/billing", "💳", "Abonnement"], ["/app/profile", "👤", "Profil"],
];

export function AppShell({ user, children }: { user: User; children: React.ReactNode }) {
  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-ink-700/60 bg-ink-900/60 p-5 md:flex">
        <Logo href="/app" />
        <nav className="mt-8 space-y-1">
          {NAV.map(([href, icon, label]) => (
            <Link key={href} href={href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 hover:bg-ink-700/60 hover:text-white">
              <span>{icon}</span>{label}
            </Link>
          ))}
          {user.role === "ADMIN" && <Link href="/admin" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-amber-300 hover:bg-ink-700/60">🛡️ Administration</Link>}
        </nav>
        <div className="card mt-auto p-4">
          <p className="text-xs text-slate-400">Crédits</p>
          <p className="text-2xl font-bold text-white">{user.credits}</p>
          <p className="text-xs text-slate-500">Plan {PLANS[user.plan as PlanId]?.name}</p>
          <Link href="/app/billing" className="btn-primary mt-3 w-full py-2 text-xs">Recharger</Link>
        </div>
        <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <span className="truncate">{user.email}</span><LogoutButton />
        </div>
      </aside>
      <header className="flex items-center justify-between border-b border-ink-700/60 px-4 py-3 md:hidden">
        <Logo href="/app" />
        <Link href="/app/billing" className="badge bg-brand-500/15 text-brand-400">{user.credits} crédits</Link>
      </header>
      <main className="flex-1 px-4 pb-28 pt-6 md:px-10 md:pb-10">
        {user.status === "SUSPENDED" && <div className="mb-6 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">Votre compte est suspendu : {user.suspendedReason}. Contactez le support.</div>}
        {children}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink-700 bg-ink-900/95 backdrop-blur md:hidden">
        {NAV.map(([href, icon, label]) => (
          <Link key={href} href={href} className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] text-slate-400"><span className="text-lg">{icon}</span>{label}</Link>
        ))}
      </nav>
    </div>
  );
}
