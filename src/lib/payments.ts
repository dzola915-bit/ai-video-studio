import crypto from "node:crypto";
import { prisma } from "./db";
import { addCredits } from "./credits";
import { HttpError } from "./auth";
import { PLANS, PERIOD_DAYS, TOPUP, type PlanId } from "./plans";
import { sendEmail, templates, type PaymentInstructions } from "./email";
import { stripe, stripeConfigured } from "./stripe";
import { logError } from "./errors";
import type { PaymentOrder, User } from "@prisma/client";

const DAY = 86_400_000;
const ORDER_TTL_DAYS = 5;

export type PaymentMethod = "manual" | "stripe";

export function availableMethods(): PaymentMethod[] {
  const m: PaymentMethod[] = [];
  if (stripeConfigured()) m.push("stripe");
  if (process.env.BANK_IBAN) m.push("manual");
  return m;
}

export function orderLabel(o: Pick<PaymentOrder, "kind" | "plan">) {
  return o.kind === "TOPUP" ? `Recharge ${TOPUP.credits} crédits` : `Plan ${PLANS[o.plan as PlanId]?.name ?? o.plan} (30 jours)`;
}

/** Code court que le client indique dans le libellé du virement. */
const orderCode = () => "AVS" + crypto.randomInt(100000, 999999);

export function instructions(o: PaymentOrder): PaymentInstructions {
  const lines: [string, string][] = [];
  if (o.provider === "manual") {
    if (process.env.BANK_NAME) lines.push(["Banque", process.env.BANK_NAME]);
    if (process.env.BANK_ACCOUNT_HOLDER) lines.push(["Titulaire", process.env.BANK_ACCOUNT_HOLDER]);
    if (process.env.BANK_IBAN) lines.push(["IBAN", process.env.BANK_IBAN]);
    if (process.env.BANK_BIC) lines.push(["BIC", process.env.BANK_BIC]);
    lines.push(["Valable jusqu'au", o.expiresAt.toLocaleDateString("fr-FR")]);
  }
  return { amountEur: o.amountEur, label: orderLabel(o), orderCode: o.reference ?? o.id, lines };
}

/** Crée (ou réutilise) une commande en attente. */
export async function createOrder(user: User, kind: "SUBSCRIPTION" | "TOPUP", method: PaymentMethod, plan?: PlanId, opts: { renewal?: boolean } = {}) {
  if (!availableMethods().includes(method)) throw new HttpError(400, "Moyen de paiement indisponible");
  if (kind === "SUBSCRIPTION" && (!plan || plan === "FREE" || !PLANS[plan])) throw new HttpError(400, "Plan invalide");
  const amountEur = kind === "TOPUP" ? TOPUP.priceEur : PLANS[plan!].priceEur;

  const existing = await prisma.paymentOrder.findFirst({
    where: { userId: user.id, status: "PENDING", kind, plan: plan ?? null, provider: method, expiresAt: { gt: new Date() } },
  });
  if (existing && method !== "stripe") return existing;

  const open = await prisma.paymentOrder.count({ where: { userId: user.id, status: "PENDING" } });
  if (open >= 5) throw new HttpError(429, "Trop de commandes en attente. Annulez-en une d'abord.");

  const expiresAt = new Date(Date.now() + ORDER_TTL_DAYS * DAY);
  let order = await prisma.paymentOrder.create({
    data: { userId: user.id, provider: method, kind, plan: plan ?? null, amountEur, expiresAt, reference: method === "manual" ? orderCode() : null },
  });


  if (method !== "stripe") {
    const instr = instructions(order);
    if (opts.renewal) await sendEmail(user.email, "renewalDue", templates.renewalDue(PLANS[plan!].name, instr, user.currentPeriodEnd ?? expiresAt));
    else await sendEmail(user.email, "orderCreated", templates.orderCreated(instr));
    if (method === "manual" && process.env.ADMIN_REPORT_EMAIL)
      await sendEmail(process.env.ADMIN_REPORT_EMAIL, "adminNewOrder", templates.adminNewOrder(user.email, instr));
  }
  return order;
}

/** Paiement unique par carte (recharge de crédits). */
export async function stripeCheckoutUrl(order: PaymentOrder, user: User) {
  const { ensureCustomer } = await import("./stripe-billing");
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer: await ensureCustomer(user),
    invoice_creation: { enabled: true },
    locale: "fr",
    client_reference_id: user.id,
    metadata: { orderId: order.id },
    line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: Math.round(order.amountEur * 100), product_data: { name: orderLabel(order) } } }],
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

/** Confirme une commande (idempotent) et active plan / crédits. */
export async function markOrderPaid(orderId: string, info: { externalId?: string; confirmedBy?: string; amountEur?: number }) {
  const order = await prisma.paymentOrder.findUnique({ where: { id: orderId }, include: { user: true } });
  if (!order) throw new HttpError(404, "Commande introuvable");
  if (info.amountEur !== undefined && Math.round(info.amountEur) < order.amountEur) {
    await logError("payment", "Montant reçu inférieur au montant attendu", { orderId, received: info.amountEur, expected: order.amountEur }, order.userId);
    throw new HttpError(400, "Montant insuffisant");
  }
  const claimed = await prisma.paymentOrder.updateMany({
    where: { id: orderId, status: { in: ["PENDING", "EXPIRED"] } },
    data: { status: "PAID", paidAt: new Date(), externalId: info.externalId, confirmedBy: info.confirmedBy },
  });
  if (claimed.count !== 1) return; // déjà traitée

  const u = order.user;
  let balance: number;
  if (order.kind === "TOPUP") {
    balance = await addCredits(u.id, TOPUP.credits, "TOPUP", order.id);
  } else {
    const plan = order.plan as PlanId;
    // Prolonge depuis la fin de la période en cours si même plan, sinon démarre aujourd'hui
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
        data: { userId: u.id, number: await nextInvoiceNumber(), provider: order.provider, externalId: order.id, amountCents: order.amountEur * 100, currency: "EUR", status: "paid", description: orderLabel(order) },
      });
      break;
    } catch (e) {
      if (i === 2) await logError("payment:invoice", e, { orderId });
    }
  }
  await sendEmail(u.email, "orderPaid", templates.orderPaid(orderLabel(order), balance));
  if (order.kind === "SUBSCRIPTION") await (await import("./growth")).rewardReferral(u.id);
}


/** Tâche quotidienne (abonnements par virement) : rappels, expirations. Stripe gère les siens. */
export async function runBillingMaintenance() {
  const now = new Date();
  const stats = { remindersSent: 0, expiredPlans: 0, expiredOrders: 0, recoveredPayments: 0 };

  // 1) Commandes en attente expirées
  const exp = await prisma.paymentOrder.findMany({ where: { status: "PENDING", expiresAt: { lt: now } } });
  for (const o of exp) {
    await prisma.paymentOrder.update({ where: { id: o.id }, data: { status: "EXPIRED" } });
    stats.expiredOrders++;
  }

  // 2) Rappel 5 jours avant la fin (abonnements prépayés par virement)
  const soon = await prisma.user.findMany({
    where: { plan: { not: "FREE" }, stripeSubscriptionId: null, cancelAtPeriodEnd: false, status: "ACTIVE", currentPeriodEnd: { gt: now, lt: new Date(now.getTime() + 5 * DAY) } },
  });
  for (const u of soon) {
    const pending = await prisma.paymentOrder.findFirst({ where: { userId: u.id, kind: "SUBSCRIPTION", status: "PENDING" } });
    if (pending) continue;
    const methods = availableMethods().filter((m) => m === "manual");
    if (!methods.length) continue;
    try {
      await createOrder(u, "SUBSCRIPTION", methods[0], u.plan as PlanId, { renewal: true });
      stats.remindersSent++;
    } catch (e) {
      await logError("billing:renewal", e, {}, u.id);
    }
  }

  // 3) Fin de période (+2 jours de tolérance) → plan gratuit (crédits restants conservés)
  const ended = await prisma.user.findMany({ where: { plan: { not: "FREE" }, stripeSubscriptionId: null, currentPeriodEnd: { lt: new Date(now.getTime() - 2 * DAY) } } });
  for (const u of ended) {
    await prisma.user.update({ where: { id: u.id }, data: { plan: "FREE", subscriptionStatus: "expired", cancelAtPeriodEnd: false } });
    await sendEmail(u.email, "subscriptionExpired", templates.subscriptionExpired());
    stats.expiredPlans++;
  }

  return stats;
}
