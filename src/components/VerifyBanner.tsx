"use client";
import { useState } from "react";
import { api } from "./api";
export function VerifyBanner() {
  const [sent, setSent] = useState(false);
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
      <span>📧 Confirme o seu email para começar a gerar vídeos.</span>
      <button disabled={sent} onClick={async () => { await api("/api/auth/resend", { method: "POST" }).catch(() => {}); setSent(true); }} className="btn-ghost py-1.5 text-xs">
        {sent ? "Email enviado ✓" : "Reenviar email"}
      </button>
    </div>
  );
}
