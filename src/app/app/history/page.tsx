import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { VideoCard } from "@/components/VideoCard";

export default async function History({ searchParams }: { searchParams: { page?: string } }) {
  const user = (await getCurrentUser())!;
  const page = Math.max(1, Number(searchParams.page ?? 1) || 1);
  const items = await prisma.generation.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 13, skip: (page - 1) * 12 });
  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold text-white">Mes vidéos</h1><Link href="/app/create" className="btn-primary">+ Nouvelle vidéo</Link></div>
      {user.plan === "FREE" && items.length > 0 && (
        <div className="card mt-6 flex flex-wrap items-center justify-between gap-3 border-brand-500/50 bg-brand-500/[0.07] p-4">
          <p className="text-sm text-slate-200">✨ <b>Retirez le filigrane</b> et recevez des crédits chaque mois — dès 19 €/mois, sans engagement.</p>
          <Link href="/app/billing" className="btn-primary">Voir les offres</Link>
        </div>
      )}
      {items.length === 0 ? <div className="card mt-6 p-10 text-center text-slate-400">Aucune vidéo pour l'instant.</div> : (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.slice(0, 12).map((g) => <VideoCard key={g.id} g={{ ...g, createdAt: g.createdAt.toISOString() }} />)}
        </div>
      )}
      <div className="mt-8 flex justify-center gap-3">
        {page > 1 && <Link href={`?page=${page - 1}`} className="btn-ghost">← Précédent</Link>}
        {items.length > 12 && <Link href={`?page=${page + 1}`} className="btn-ghost">Suivant →</Link>}
      </div>
    </div>
  );
}
