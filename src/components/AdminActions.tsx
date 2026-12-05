"use client";
import { useRouter } from "next/navigation";
import { api } from "./api";

function useAct() {
  const r = useRouter();
  return async (url: string, json: unknown, confirmMsg?: string) => {
    if (confirmMsg && !confirm(confirmMsg)) return;
    try { await api(url, { method: url.includes("/users/") ? "PATCH" : "POST", json }); r.refresh(); } catch (e) { alert((e as Error).message); }
  };
}

export function UserActions({ id, status, email }: { id: string; status: string; email: string }) {
  const act = useAct();
  const u = `/api/admin/users/${id}`;
  return (
    <div className="flex flex-wrap gap-2 text-xs">
      <button className="text-accent-400 hover:underline" onClick={() => { const v = prompt(`Créditos a adicionar (negativo para retirar) — ${email}`); if (v && !isNaN(+v)) act(u, { action: "credits", amount: Math.trunc(+v), reason: prompt("Motivo (opcional)") ?? undefined }); }}>Créditos</button>
      <button className="text-brand-400 hover:underline" onClick={() => { const p = prompt("Plano (FREE, STARTER, PRO, BUSINESS):")?.toUpperCase(); if (p) act(u, { action: "setPlan", plan: p, days: 30 }); }}>Plano</button>
      <button className="text-slate-400 hover:underline" onClick={() => act(u, { action: "verifyEmail" })}>Validar email</button>
      {status === "SUSPENDED"
        ? <button className="text-emerald-300 hover:underline" onClick={() => act(u, { action: "unsuspend" })}>Reativar</button>
        : <button className="text-red-300 hover:underline" onClick={() => { const reason = prompt(`Suspender ${email}? Motivo:`); if (reason) act(u, { action: "suspend", reason }); }}>Suspender</button>}
    </div>
  );
}

export function OrderAdminActions({ id, label }: { id: string; label: string }) {
  const act = useAct();
  return (
    <div className="flex gap-2">
      <button className="btn-primary px-3 py-1.5 text-xs" onClick={() => act(`/api/admin/orders/${id}`, { action: "confirm" }, `Confirmar que recebeu o pagamento de ${label}? Os créditos serão ativados.`)}>✓ Confirmar</button>
      <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => act(`/api/admin/orders/${id}`, { action: "reject" }, "Rejeitar esta encomenda?")}>✕</button>
    </div>
  );
}

export function RefundButton({ id }: { id: string }) {
  const act = useAct();
  return <button className="text-xs text-amber-300 hover:underline" onClick={() => act(`/api/admin/generations/${id}`, {}, "Reembolsar os créditos desta geração?")}>Reembolsar</button>;
}
