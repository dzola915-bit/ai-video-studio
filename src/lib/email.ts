import { prisma } from "./db";
import { fmtKz } from "./plans";

const APP = () => process.env.APP_URL ?? "http://localhost:3000";
const BRAND = () => process.env.BRAND_NAME ?? "AI Video Studio Pro";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html lang="pt"><body style="margin:0;background:#07070c;font-family:Inter,Arial,sans-serif;color:#e5e7eb">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<div style="font-weight:700;font-size:18px;color:#a78bfa;margin-bottom:24px">${esc(BRAND())}</div>
<div style="background:#13131f;border:1px solid #2a2a3d;border-radius:16px;padding:28px">
<h1 style="margin:0 0 12px;font-size:20px;color:#fff">${title}</h1>
<div style="font-size:15px;line-height:1.6;color:#cbd5e1">${body}</div>
${cta ? `<a href="${cta.url}" style="display:inline-block;margin-top:20px;background:linear-gradient(90deg,#7c3aed,#06b6d4);color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600">${cta.label}</a>` : ""}
</div>
<p style="font-size:12px;color:#64748b;margin-top:20px">Recebe este email porque tem uma conta ${esc(BRAND())}. <a href="${APP()}/app/profile" style="color:#94a3b8">Gerir preferências</a></p>
</div></body></html>`;
}

export type PaymentInstructions = { amountKz: number; label: string; orderCode: string; lines: [string, string][] };
const instructionsHtml = (p: PaymentInstructions) =>
  `<table style="width:100%;font-size:14px;margin:12px 0">${[["Montante", fmtKz(p.amountKz)], ["Descrição / referência", p.orderCode], ...p.lines]
    .map(([k, v]) => `<tr><td style="padding:4px 0;color:#94a3b8">${esc(k)}</td><td style="text-align:right;color:#fff"><b>${esc(v)}</b></td></tr>`).join("")}</table>`;

export const templates = {
  verify: (token: string) => ({
    subject: "Confirme o seu email",
    html: layout("Bem-vindo 👋", "Confirme o seu email para ativar os seus 20 créditos grátis e criar os primeiros vídeos com IA.",
      { label: "Confirmar email", url: `${APP()}/api/auth/verify?token=${token}` }),
  }),
  generationDone: (id: string, prompt: string) => ({
    subject: "O seu vídeo IA está pronto 🎬",
    html: layout("Vídeo pronto", `Geração concluída: «${esc(prompt.slice(0, 120))}»`, { label: "Ver o vídeo", url: `${APP()}/app/history#${id}` }),
  }),
  generationFailed: (prompt: string) => ({
    subject: "Falha na geração – créditos devolvidos",
    html: layout("A geração falhou", `Não foi possível gerar «${esc(prompt.slice(0, 120))}». Os seus créditos foram devolvidos na totalidade.`,
      { label: "Tentar novamente", url: `${APP()}/app/create` }),
  }),
  lowCredits: (credits: number) => ({
    subject: "Os seus créditos estão a acabar",
    html: layout("Créditos baixos", `Restam-lhe <b>${credits}</b> créditos. Recarregue ou mude de plano para continuar a criar.`,
      { label: "Recarregar", url: `${APP()}/app/billing` }),
  }),
  orderCreated: (p: PaymentInstructions) => ({
    subject: `Pagamento pendente – ${p.label}`,
    html: layout("Instruções de pagamento", `Para ativar <b>${esc(p.label)}</b>, efetue o pagamento:${instructionsHtml(p)}Os créditos são ativados assim que o pagamento for confirmado.`,
      { label: "Ver a minha encomenda", url: `${APP()}/app/billing` }),
  }),
  orderPaid: (label: string, credits: number) => ({
    subject: "Pagamento confirmado ✅",
    html: layout("Obrigado!", `O seu pagamento de <b>${esc(label)}</b> foi confirmado. Saldo atual: <b>${credits}</b> créditos.`,
      { label: "Criar um vídeo", url: `${APP()}/app/create` }),
  }),
  renewalDue: (plan: string, p: PaymentInstructions, due: Date) => ({
    subject: `Renovação do plano ${plan} – pagamento até ${due.toLocaleDateString("pt-AO")}`,
    html: layout("Renove a sua subscrição", `O seu plano <b>${esc(plan)}</b> termina a ${due.toLocaleDateString("pt-AO")}. Para continuar sem interrupção:${instructionsHtml(p)}`,
      { label: "Renovar", url: `${APP()}/app/billing` }),
  }),
  subscriptionExpired: () => ({
    subject: "A sua subscrição terminou",
    html: layout("Subscrição terminada", "O seu plano expirou por falta de pagamento. Os seus vídeos continuam disponíveis para download. Pode reativar a qualquer momento.",
      { label: "Ver planos", url: `${APP()}/app/billing` }),
  }),
  paymentFailed: () => ({
    subject: "Falha no pagamento – ação necessária",
    html: layout("Pagamento recusado", "A renovação da sua subscrição falhou. Atualize o meio de pagamento para evitar a interrupção do serviço.",
      { label: "Atualizar pagamento", url: `${APP()}/app/billing` }),
  }),
  adminNewOrder: (email: string, p: PaymentInstructions) => ({
    subject: `💰 Nova encomenda ${p.orderCode} – ${fmtKz(p.amountKz)}`,
    html: layout("Nova encomenda a confirmar", `Cliente: <b>${esc(email)}</b>${instructionsHtml(p)}Verifique a receção na conta bancária e confirme no painel.`,
      { label: "Confirmar pagamentos", url: `${APP()}/admin#payments` }),
  }),
  adminReport: (r: Record<string, string | number>) => ({
    subject: `Relatório de atividade – ${new Date().toLocaleDateString("pt-AO")}`,
    html: layout("Últimas 24 h",
      `<table style="width:100%;font-size:14px">${Object.entries(r).map(([k, v]) => `<tr><td style="padding:4px 0;color:#94a3b8">${esc(k)}</td><td style="text-align:right;color:#fff"><b>${esc(String(v))}</b></td></tr>`).join("")}</table>`,
      { label: "Painel admin", url: `${APP()}/admin` }),
  }),
};

export async function sendEmail(to: string, template: keyof typeof templates, content: { subject: string; html: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`📧 [email:${template}] → ${to} : ${content.subject}`);
    await prisma.emailLog.create({ data: { to, template, subject: content.subject, status: "LOGGED" } }).catch(() => {});
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject: content.subject, html: content.html }),
    });
    if (!res.ok) throw new Error(`Resend HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    await prisma.emailLog.create({ data: { to, template, subject: content.subject, status: "SENT" } });
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error("[email]", error);
    await prisma.emailLog.create({ data: { to, template, subject: content.subject, status: "FAILED", error } }).catch(() => {});
  }
}
