"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PLANS, PAID_PLANS, TOPUP, fmtEur, type PlanId } from "@/lib/plans";
import { api } from "./api";

type Method = "manual" | "stripe";
const METHOD_LABEL: Record<Method, string> = { stripe: "💳 Carte bancaire", manual: "🏦 Virement bancaire" };
type Instr = { amountEur: number; label: string; orderCode: string; lines: [string, string][] };

export function BillingClient({ currentPlan, methods, cancelAtPeriodEnd, hasPeriod, stripeSub }: { currentPlan: PlanId; methods: Method[]; cancelAtPeriodEnd: boolean; hasPeriod: boolean; stripeSub: boolean }) {
  const router = useRouter();
  const [method, setMethod] = useState<Method>(methods[0]);
  const [waiver, setWaiver] = useState(false);
  const [instr, setInstr] = useState<Instr | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  async function order(kind: "SUBSCRIPTION" | "TOPUP", plan?: PlanId) {
    setErr("");
    if (!waiver) return setErr("Cochez d'abord la case d'accès immédiat au service (en bas des offres).");
    setBusy(plan ?? kind);
    try {
      const r = await api("/api/billing/order", { method: "POST", json: { kind, plan, method, waiver: true } });
      if (r.redirect) { window.location.href = r.redirect; return; }
      setInstr(r.instructions);
      router.refresh();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }
  async function portal() {
    setBusy("portal");
    try { const r = await api("/api/billing/portal", { method: "POST" }); window.location.href = r.redirect; }
    catch (e) { setErr((e as Error).message); setBusy(""); }
  }
  async function toggleCancel(cancel: boolean) {
    if (cancel && !confirm("Annuler le renouvellement ? Le plan reste actif jusqu'à la fin de la période payée.")) return;
    await api("/api/billing/cancel", { method: "POST", json: { cancel } });
    router.refresh();
  }

  if (!methods.length) return <p className="card p-6 text-slate-400">Les paiements ne sont pas encore configurés.</p>;

  return (
    <div className="space-y-6">
      {stripeSub && (
        <div className="card flex flex-wrap items-center justify-between gap-4 border-brand-500/40 p-6">
          <div><h3 className="font-semibold text-white">💳 Abonnement par carte actif</h3>
            <p className="text-sm text-slate-400">Prélèvement automatique chaque mois. Changez de plan, de carte, résiliez ou téléchargez vos factures.</p></div>
          <button onClick={portal} disabled={!!busy} className="btn-primary">{busy === "portal" ? "…" : "Gérer mon abonnement"}</button>
        </div>
      )}
      {methods.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {methods.map((m) => (
            <button key={m} onClick={() => setMethod(m)} className={`rounded-xl border px-4 py-2 text-sm ${method === m ? "border-brand-500 bg-brand-500/10 text-white" : "border-ink-600 text-slate-400"}`}>{METHOD_LABEL[m]}</button>
          ))}
        </div>
      )}
      {err && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
      {instr && (
        <div className="card border-emerald-500/50 p-6">
          <h3 className="text-lg font-semibold text-white">✅ Commande créée — {instr.label}</h3>
          <p className="mt-1 text-sm text-slate-400">Effectuez le virement avec les informations ci-dessous (également envoyées par email) :</p>
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-lg bg-ink-900 p-3"><dt className="text-slate-500">Montant</dt><dd className="text-lg font-bold text-white">{fmtEur(instr.amountEur)}</dd></div>
            <div className="rounded-lg bg-ink-900 p-3"><dt className="text-slate-500">Libellé à indiquer</dt><dd className="font-mono text-lg font-bold text-accent-400">{instr.orderCode}</dd></div>
            {instr.lines.map(([k, v]) => <div key={k} className="rounded-lg bg-ink-900 p-3"><dt className="text-slate-500">{k}</dt><dd className="font-medium text-white">{v}</dd></div>)}
          </dl>
        </div>
      )}
      <div className="grid gap-5 md:grid-cols-3">
        {PAID_PLANS.map((id) => {
          const p = PLANS[id];
          const current = currentPlan === id;
          return (
            <div key={id} className={`card relative p-6 ${p.highlight ? "border-2 border-brand-500 bg-brand-500/[0.06]" : ""}`}>
              {p.highlight && <span className="badge absolute -top-3 left-6 bg-gradient-to-r from-brand-600 to-accent-500 text-white">⭐ Le plus choisi</span>}
              <div className="flex items-center justify-between"><h3 className="font-semibold text-white">{p.name}</h3>{current && <span className="badge bg-emerald-500/20 text-emerald-300">Actuel</span>}</div>
              <p className="mt-2"><span className="text-2xl font-bold text-white">{fmtEur(p.priceEur)}</span><span className="text-sm text-slate-400"> / 30 jours</span></p>
              <ul className="mt-4 space-y-1.5 text-sm text-slate-300">{p.features.map((f) => <li key={f}>✓ {f}</li>)}</ul>
              {stripeSub ? (
                <button onClick={portal} disabled={!!busy || current} className="btn-ghost mt-5 w-full">{current ? "Votre plan actuel" : `Passer au ${p.name}`}</button>
              ) : (
                <button onClick={() => order("SUBSCRIPTION", id)} disabled={!!busy} className={`${p.highlight ? "btn-primary" : "btn-ghost"} mt-5 w-full`}>
                  {busy === id ? "…" : current ? "Renouveler maintenant" : `Choisir ${p.name}`}
                </button>
              )}
              <p className="mt-2 text-center text-xs text-slate-500">{method === "stripe" ? "Renouvellement automatique · résiliable à tout moment" : "Prépayé 30 jours · rappel avant échéance"}</p>
            </div>
          );
        })}
      </div>
      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div><h3 className="font-semibold text-white">Recharge de crédits</h3><p className="text-sm text-slate-400">{TOPUP.credits} crédits pour {fmtEur(TOPUP.priceEur)} — sans date d'expiration</p></div>
        <button onClick={() => order("TOPUP")} disabled={!!busy} className="btn-ghost">{busy === "TOPUP" ? "…" : "Acheter une recharge"}</button>
      </div>
      <label className="flex gap-3 rounded-xl border border-ink-600 bg-ink-900/60 p-4 text-sm text-slate-300">
        <input type="checkbox" checked={waiver} onChange={(e) => setWaiver(e.target.checked)} className="mt-1" />
        <span>Je demande l'accès immédiat au service et je reconnais <b>renoncer à mon droit de rétractation</b> de 14 jours dès l'activation des crédits (art. L221-28 du Code de la consommation). J'accepte les <a href="/legal/cgv" target="_blank" className="text-brand-400 underline">conditions générales de vente</a>.</span>
      </label>
      {currentPlan !== "FREE" && hasPeriod && !stripeSub && (
        <div className="text-sm text-slate-400">
          {cancelAtPeriodEnd ? <>Renouvellement annulé. <button onClick={() => toggleCancel(false)} className="text-brand-400 underline">Réactiver</button></>
            : <button onClick={() => toggleCancel(true)} className="text-slate-500 underline hover:text-red-300">Annuler le renouvellement de l'abonnement</button>}
        </div>
      )}
    </div>
  );
}

export function OrderActions({ id, status, hasProof }: { id: string; status: string; hasProof: boolean }) {
  const router = useRouter();
  if (status !== "PENDING") return null;
  return (
    <span className="flex gap-3">
      {!hasProof && <button className="text-accent-400 hover:underline" onClick={async () => {
        const proofNote = prompt("Référence du virement :");
        if (!proofNote) return;
        try { await api(`/api/billing/order/${id}`, { method: "PATCH", json: { proofNote } }); router.refresh(); } catch (e) { alert((e as Error).message); }
      }}>J'ai payé</button>}
      <button className="text-slate-500 hover:text-red-300" onClick={async () => { await api(`/api/billing/order/${id}`, { method: "DELETE" }); router.refresh(); }}>Annuler</button>
    </span>
  );
}
