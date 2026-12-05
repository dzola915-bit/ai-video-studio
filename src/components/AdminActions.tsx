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
      <button className="text-accent-400 hover:underline" onClick={() => { const v = prompt(`Crédits à ajouter (négatif pour retirer) — ${email}`); if (v && !isNaN(+v)) act(u, { action: "credits", amount: Math.trunc(+v), reason: prompt("Motif (facultatif)") ?? undefined }); }}>Crédits</button>
      <button className="text-brand-400 hover:underline" onClick={() => { const p = prompt("Plan (FREE, STARTER, PRO, BUSINESS) :")?.toUpperCase(); if (p) act(u, { action: "setPlan", plan: p, days: 30 }); }}>Plan</button>
      <button className="text-slate-400 hover:underline" onClick={() => act(u, { action: "verifyEmail" })}>Valider l'email</button>
      {status === "SUSPENDED"
        ? <button className="text-emerald-300 hover:underline" onClick={() => act(u, { action: "unsuspend" })}>Réactiver</button>
        : <button className="text-red-300 hover:underline" onClick={() => { const reason = prompt(`Suspendre ${email} ? Motif :`); if (reason) act(u, { action: "suspend", reason }); }}>Suspendre</button>}
    </div>
  );
}

export function OrderAdminActions({ id, label }: { id: string; label: string }) {
  const act = useAct();
  return (
    <div className="flex gap-2">
      <button className="btn-primary px-3 py-1.5 text-xs" onClick={() => act(`/api/admin/orders/${id}`, { action: "confirm" }, `Confirmer la réception du paiement de ${label} ? Les crédits seront activés.`)}>✓ Confirmer</button>
      <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => act(`/api/admin/orders/${id}`, { action: "reject" }, "Rejeter cette commande ?")}>✕</button>
    </div>
  );
}

export function RefundButton({ id }: { id: string }) {
  const act = useAct();
  return <button className="text-xs text-amber-300 hover:underline" onClick={() => act(`/api/admin/generations/${id}`, {}, "Rembourser les crédits de cette génération ?")}>Rembourser</button>;
}
