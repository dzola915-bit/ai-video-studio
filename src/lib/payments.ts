import crypto from "node:crypto";
import { prisma } from "./db";
import { addCredits } from "./credits";
import { HttpError } from "./auth";
import { PLANS, PERIOD_DAYS, TOPUP, type PlanId } from "./plans";
import { sendEmail, templates, type PaymentInstructions } from "./email";
import * as proxypay from "./proxypay";
import { stripe, stripeConfigured } from "./stripe";
import { logError } from "./errors";
import type { PaymentOrder, User } from "@prisma/client";

const DAY = 86_400_000;
const ORDER_TTL_DAYS = 5;

export type PaymentMethod = "manual" | "proxypay" | "stripe";

export function availableMethods(): PaymentMethod[] {
  const m: PaymentMethod[] = [];
  if (proxypay.proxypayConfigured()) m.push("proxypay");
  if (process.env.BANK_IBAN || process.env.MCX_EXPRESS_PHONE) m.push("manual");
  if (stripeConfigured()) m.push("stripe");
  return m;
}

export function orderLabel(o: Pick<PaymentOrder, "kind" | "plan">) {
  return o.kind === "TOPUP" ? `Recarga ${TOPUP.credits} créditos` : `Plano ${PLANS[o.plan as PlanId]?.name ?? o.plan} (30 dias)`;
}

/** Código curto que o cliente coloca no descritivo da transferência para identificação. */
const orderCode = () => "AVS" + crypto.randomInt(100000, 999999);

export function instructions(o: PaymentOrder): PaymentInstructions {
  const lines: [string, string][] = [];
  if (o.provider === "proxypay") {
    lines.push(["Entidade", o.entity ?? ""], ["Referência", o.reference ?? ""], ["Onde pagar", "ATM Multicaixa, Multicaixa Express ou Internet Banking → Pagamentos → Por referência"]);
  } else if (o.provider === "manual") {
    if (process.env.MCX_EXPRESS_PHONE) lines.push(["Multicaixa Express (nº)", process.env.MCX_EXPRESS_PHONE]);
    if (process.env.BANK_NAME) lines.push(["Banco", process.env.BANK_NAME]);
    if (process.env.BANK_ACCOUNT_HOLDER) lines.push(["Titular", process.env.BANK_ACCOUNT_HOLDER]);
    if (process.env.BANK_IBAN) lines.push(["IBAN", process.env.BANK_IBAN]);
    lines.push(["Válido até", o.expiresAt.toLocaleDateString("pt-AO")]);
  }
  return { amountKz: o.amountKz, label: orderLabel(o), orderCode: o.reference ?? o.id, lines };
}

/** Cria (ou reutiliza) uma encomenda pendente. */
export async function createOrder(user: User, kind: "SUBSCRIPTION" | "TOPUP", method: PaymentMethod, plan?: PlanId, opts: { renewal?: boolean } = {}) {
  if (!availableMethods().includes(method)) throw new HttpError(400, "Método de pagamento indisponível");
  if (kind === "SUBSCRIPTION" && (!plan || plan === "FREE" || !PLANS[plan])) throw new HttpError(400, "Plano inválido");
  const amountKz = kind === "TOPUP" ? TOPUP.priceKz : PLANS[plan!].priceKz;

  const existing = await prisma.paymentOrder.findFirst({
    where: { userId: user.id, status: "PENDING", kind, plan: plan ?? null, provider: method, expiresAt: { gt: new Date() } },
  });
  if (existing && method !== "stripe") return existing;

  const open = await prisma.paymentOrder.count({ where: { userId: user.id, status: "PENDING" } });
  if (open >= 5) throw new HttpError(429, "Tem demasiadas encomendas pendentes. Cancele uma primeiro.");

  const expiresAt = new Date(Date.now() + ORDER_TTL_DAYS * DAY);
  let order = await prisma.paymentOrder.create({
    data: { userId: user.id, provider: method, kind, plan: plan ?? null, amountKz, expiresAt, reference: method === "manual" ? orderCode() : null },
  });

  if (method === "proxypay") {
    try {
      const ref = await proxypay.createReference(amountKz, expiresAt, order.id);
      order = await prisma.paymentOrder.update({ where: { id: order.id }, data: ref });
    } catch (e) {
      await prisma.paymentOrder.update({ where: { id: order.id }, data: { status: "CANCELED" } });
      await logError("payment:proxypay", e, { orderId: order.id }, user.id);
      throw new HttpError(502, "Não foi possível gerar a referência Multicaixa. Tente novamente.");
    }
  }

  if (method !== "stripe") {
    const instr = instructions(order);
    if (opts.renewal) await sendEmail(user.email, "renewalDue", templates.renewalDue(PLANS[plan!].name, instr, user.currentPeriodEnd ?? expiresAt));
    else await sendEmail(user.email, "orderCreated", templates.orderCreated(instr));
    if (method === "manual" && process.env.ADMIN_REPORT_EMAIL)
      await sendEmail(process.env.ADMIN_REPORT_EMAIL, "adminNewOrder", templates.adminNewOrder(user.email, instr));
  }
  return order;
}

/** Sessão Stripe Checkout (pagamento único) para clientes internacionais com cartão. */
export async function stripeCheckoutUrl(order: PaymentOrder, user: User) {
  const kzPerEur = Number(process.env.KZ_PER_EUR ?? 1000);
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: user.email,
    client_reference_id: user.id,
    metadata: { orderId: order.id },
    line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: Math.round((order.amountKz / kzPerEur) * 100), product_data: { name: orderLabel(order) } } }],
    success_url: `${process.env.APP_URL}/app/billing?paid=1`,
    cancel_url: `${process.env.APP_URL}/app/billing`,
  });
  return session.url!;
}

async function nextInvoiceNumber() {
  const year = new Date().getFullYear();
  const count = await prisma.invoice.count({ where: { number: { startsWith: `AVS-${year}-` } } });
  return `AVS-${year}-${String(count + 1).padStart(6, "0")}`;
}

/** Confirma uma encomenda (idempotente) e ativa plano/créditos. */
export async function markOrderPaid(orderId: string, info: { externalId?: string; confirmedBy?: string; amountKz?: number }) {
  const order = await prisma.paymentOrder.findUnique({ where: { id: orderId }, include: { user: true } });
  if (!order) throw new HttpError(404, "Encomenda não encontrada");
  if (info.amountKz !== undefined && Math.round(info.amountKz) < order.amountKz) {
    await logError("payment", "Montante recebido inferior ao esperado", { orderId, received: info.amountKz, expected: order.amountKz }, order.userId);
    throw new HttpError(400, "Montante insuficiente");
  }
  const claimed = await prisma.paymentOrder.updateMany({
    where: { id: orderId, status: { in: ["PENDING", "EXPIRED"] } },
    data: { status: "PAID", paidAt: new Date(), externalId: info.externalId, confirmedBy: info.confirmedBy },
  });
  if (claimed.count !== 1) return; // já processada

  const u = order.user;
  let balance: number;
  if (order.kind === "TOPUP") {
    balance = await addCredits(u.id, TOPUP.credits, "TOPUP", order.id);
  } else {
    const plan = order.plan as PlanId;
    // Prolonga a partir do fim do período atual se for o mesmo plano, senão começa hoje
    const start = u.plan === plan && u.currentPeriodEnd && u.currentPeriodEnd > new Date() ? u.currentPeriodEnd : new Date();
    await prisma.user.update({
      where: { id: u.id },
      data: { plan, subscriptionStatus: "active", cancelAtPeriodEnd: false, currentPeriodEnd: new Date(start.getTime() + PERIOD_DAYS * DAY) },
    });
    balance = await addCredits(u.id, PLANS[plan].monthlyCredits, u.plan === plan ? "RENEWAL" : "SUBSCRIPTION", order.id);
  }

  for (let i = 0; i < 3; i++) {
    try {
      await prisma.invoice.create({
        data: { userId: u.id, number: await nextInvoiceNumber(), provider: order.provider, externalId: order.id, amountCents: order.amountKz * 100, currency: "AOA", status: "paid", description: orderLabel(order) },
      });
      break;
    } catch (e) {
      if (i === 2) await logError("payment:invoice", e, { orderId });
    }
  }
  await sendEmail(u.email, "orderPaid", templates.orderPaid(orderLabel(order), balance));
}

/** Callback ProxyPay → encontra a encomenda pela referência. */
export async function handleProxyPayPayment(p: proxypay.ProxyPayPayment) {
  const order = await prisma.paymentOrder.findUnique({ where: { reference: String(p.reference_id) } });
  if (!order) {
    await logError("payment:proxypay", "Pagamento sem encomenda correspondente", { payment: p });
    return;
  }
  await markOrderPaid(order.id, { externalId: `proxypay:${p.id}`, amountKz: Number(p.amount) });
}

/** Tarefa diária: lembretes de renovação, expirações, recuperação de pagamentos. */
export async function runBillingMaintenance() {
  const now = new Date();
  const stats = { remindersSent: 0, expiredPlans: 0, expiredOrders: 0, recoveredPayments: 0 };

  // 1) Encomendas pendentes expiradas
  const exp = await prisma.paymentOrder.findMany({ where: { status: "PENDING", expiresAt: { lt: now } } });
  for (const o of exp) {
    await prisma.paymentOrder.update({ where: { id: o.id }, data: { status: "EXPIRED" } });
    if (o.provider === "proxypay" && o.reference) await proxypay.deleteReference(o.reference);
    stats.expiredOrders++;
  }

  // 2) Lembretes 5 dias antes do fim (subscrições pré-pagas)
  const soon = await prisma.user.findMany({
    where: { plan: { not: "FREE" }, cancelAtPeriodEnd: false, status: "ACTIVE", currentPeriodEnd: { gt: now, lt: new Date(now.getTime() + 5 * DAY) } },
  });
  for (const u of soon) {
    const pending = await prisma.paymentOrder.findFirst({ where: { userId: u.id, kind: "SUBSCRIPTION", status: "PENDING" } });
    if (pending) continue;
    const methods = availableMethods().filter((m) => m !== "stripe");
    if (!methods.length) continue;
    try {
      await createOrder(u, "SUBSCRIPTION", methods[0], u.plan as PlanId, { renewal: true });
      stats.remindersSent++;
    } catch (e) {
      await logError("billing:renewal", e, {}, u.id);
    }
  }

  // 3) Fim do período (+2 dias de tolerância) → regresso ao plano grátis (créditos restantes mantidos)
  const ended = await prisma.user.findMany({ where: { plan: { not: "FREE" }, currentPeriodEnd: { lt: new Date(now.getTime() - 2 * DAY) } } });
  for (const u of ended) {
    await prisma.user.update({ where: { id: u.id }, data: { plan: "FREE", subscriptionStatus: "expired", cancelAtPeriodEnd: false } });
    await sendEmail(u.email, "subscriptionExpired", templates.subscriptionExpired());
    stats.expiredPlans++;
  }

  // 4) Recuperação ProxyPay (caso um webhook tenha falhado)
  if (proxypay.proxypayConfigured()) {
    try {
      for (const p of await proxypay.listPayments()) {
        await handleProxyPayPayment(p);
        await proxypay.ackPayment(p.id);
        stats.recoveredPayments++;
      }
    } catch (e) {
      await logError("payment:proxypay", e, { phase: "recovery" });
    }
  }
  return stats;
}
