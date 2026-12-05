const S: Record<string, [string, string]> = {
  QUEUED: ["Na fila", "bg-slate-500/20 text-slate-300"], PROCESSING: ["A gerar…", "bg-brand-500/20 text-brand-400 animate-pulse"],
  SUCCEEDED: ["Pronto", "bg-emerald-500/20 text-emerald-300"], FAILED: ["Falhou", "bg-red-500/20 text-red-300"],
  PENDING: ["Pendente", "bg-amber-500/20 text-amber-300"], PAID: ["Pago", "bg-emerald-500/20 text-emerald-300"],
  EXPIRED: ["Expirado", "bg-slate-500/20 text-slate-400"], CANCELED: ["Cancelado", "bg-slate-500/20 text-slate-400"],
  ACTIVE: ["Ativo", "bg-emerald-500/20 text-emerald-300"], SUSPENDED: ["Suspenso", "bg-red-500/20 text-red-300"],
};
export function StatusBadge({ status }: { status: string }) {
  const [l, c] = S[status] ?? [status, "bg-slate-500/20 text-slate-300"];
  return <span className={`badge ${c}`}>{l}</span>;
}
