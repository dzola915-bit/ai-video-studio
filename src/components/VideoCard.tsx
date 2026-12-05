"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MODES, type ModeId } from "@/lib/plans";
import { StatusBadge } from "./StatusBadge";
import { api } from "./api";

export type Gen = { id: string; mode: string; prompt: string; status: string; error: string | null; creditsCost: number; createdAt: string };

export function VideoCard({ g: initial }: { g: Gen }) {
  const [g, setG] = useState(initial);
  const router = useRouter();
  const active = g.status === "QUEUED" || g.status === "PROCESSING";

  useEffect(() => {
    if (!active) return;
    const t = setInterval(async () => {
      try {
        const r = await api(`/api/generations/${g.id}`);
        setG((x) => ({ ...x, status: r.status, error: r.error }));
        if (r.status === "SUCCEEDED" || r.status === "FAILED") router.refresh();
      } catch { /* rede instável: tenta de novo */ }
    }, 4000);
    return () => clearInterval(t);
  }, [active, g.id, router]);

  async function remove() {
    if (!confirm("Apagar este vídeo definitivamente?")) return;
    await api(`/api/generations/${g.id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div id={g.id} className="card overflow-hidden">
      <div className="relative aspect-video bg-ink-900">
        {g.status === "SUCCEEDED" ? (
          <video src={`/api/generations/${g.id}/download`} controls playsInline preload="metadata" className="h-full w-full object-contain" />
        ) : (
          <div className="grid h-full place-items-center text-center text-sm text-slate-400">
            {active ? <div><div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />A IA está a criar o seu vídeo…<br /><span className="text-xs text-slate-500">1 a 5 minutos</span></div>
              : <div className="px-4 text-red-300">⚠️ {g.error ?? "Falhou"}<br /><span className="text-xs text-slate-400">{g.creditsCost} créditos devolvidos</span></div>}
          </div>
        )}
      </div>
      <div className="space-y-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">{MODES[g.mode as ModeId]?.icon} {MODES[g.mode as ModeId]?.label}</span>
          <StatusBadge status={g.status} />
        </div>
        <p className="line-clamp-2 text-sm text-slate-200">{g.prompt}</p>
        <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
          <span>{new Date(g.createdAt).toLocaleString("pt-AO")} · {g.creditsCost} cr.</span>
          <span className="flex gap-3">
            {g.status === "SUCCEEDED" && <a href={`/api/generations/${g.id}/download?download=1`} className="text-accent-400 hover:underline">⬇ Descarregar</a>}
            {!active && <button onClick={remove} className="hover:text-red-300">Apagar</button>}
          </span>
        </div>
      </div>
    </div>
  );
}
