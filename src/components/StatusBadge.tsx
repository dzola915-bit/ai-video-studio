const S: Record<string, [string, string]> = {
  QUEUED: ["En file", "bg-slate-500/20 text-slate-300"], PROCESSING: ["En cours…", "bg-brand-500/20 text-brand-400 animate-pulse"],
  SUCCEEDED: ["Prête", "bg-emerald-500/20 text-emerald-300"], FAILED: ["Échec", "bg-red-500/20 text-red-300"],
  PENDING: ["En attente", "bg-amber-500/20 text-amber-300"], PAID: ["Payé", "bg-emerald-500/20 text-emerald-300"],
  EXPIRED: ["Expiré", "bg-slate-500/20 text-slate-400"], CANCELED: ["Annulé", "bg-slate-500/20 text-slate-400"],
  ACTIVE: ["Actif", "bg-emerald-500/20 text-emerald-300"], SUSPENDED: ["Suspendu", "bg-red-500/20 text-red-300"],
};
export function StatusBadge({ status }: { status: string }) {
  const [l, c] = S[status] ?? [status, "bg-slate-500/20 text-slate-300"];
  return <span className={`badge ${c}`}>{l}</span>;
}
