import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await getCurrentUser();
  if (!u || u.role !== "ADMIN") redirect("/app");
  return (
    <div>
      <header className="sticky top-0 z-20 border-b border-ink-700/60 bg-ink-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3">
          <div className="flex items-center gap-3"><Logo href="/admin" /><span className="badge bg-amber-500/20 text-amber-300">Admin</span></div>
          <nav className="flex gap-4 overflow-x-auto text-sm text-slate-400">
            {[["#payments", "Paiements"], ["#users", "Utilisateurs"], ["#generations", "Générations"], ["#errors", "Erreurs"]].map(([h, l]) => <a key={h} href={h} className="hover:text-white">{l}</a>)}
            <Link href="/app" className="text-brand-400">Application →</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8">{children}</main>
    </div>
  );
}
