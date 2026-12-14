// Abonnements Stripe à prélèvement automatique (France).
// Tous les traitements de webhook n'utilisent que le contenu de l'événement (pas d'appel réseau),
// ce qui les rend rapides, idempotents et testables.
import { rewardReferral } from "./growth";
import type Stripe from "stripe";
import type { User } from "@prisma/client";
import { prisma } from "./db";
import { stripe, stripeConfigured } from "./stripe";
import { addCredits } from "./credits";
import { HttpError } from "./auth";
import { PLANS, PAID_PLANS, type PlanId } from "./plans";
import { sendEmail, templates } from "./email";
import { logError } from "./errors";
import { markOrderPaid } from "./payments";

const APP = () => process.env.APP_URL ?? "http://localhost:3000";
const PRICE_ENV: Record<string, string> = { STARTER: "STRIPE_PRICE_STARTER", PRO: "STRIPE_PRICE_PRO", BUSINESS: "STRIPE_PRICE_BUSINESS" };

export const priceFor = (plan: PlanId) => process.env[PRICE_ENV[plan] ?? ""] ?? "";
export const stripeSubscriptionsReady = () => stripeConfigured() && PAID_PLANS.every((p) => !!priceFor(p));

export function planFromPrice(priceId?: string | null): PlanId | null {
  if (!priceId) return null;
  return (PAID_PLANS.find((p) => priceFor(p) === priceId) as PlanId | undefined) ?? null;
}

const idOf = (x: string | { id: string } | null | undefined) => (typeof x === "string" ? x : x?.id ?? null);

export async function ensureCustomer(user: User) {
  if (user.stripeCustomerId) return user.stripeCustomerId;
  const c = await stripe().customers.create({
    email: user.email, name: user.name ?? undefined, preferred_locales: ["fr"], metadata: { userId: user.id },
  });
  await prisma.user.update({ where: { id: user.id }, data: { stripeCustomerId: c.id } });
  return c.id;
}

const hasLiveSubscription = (u: User) =>
  !!u.stripeSubscriptionId && ["active", "trialing", "past_due", "incomplete"].includes(u.subscriptionStatus ?? "");

/** Page de paiement Stripe pour démarrer un abonnement mensuel. */
export async function subscriptionCheckoutUrl(user: User, plan: PlanId) {
  if (!stripeSubscriptionsReady()) throw new HttpError(503, "Abonnement par carte indisponible");
  if (hasLiveSubscription(user)) throw new HttpError(409, "Vous avez déjà un abonnement : changez de plan depuis « Gérer mon abonnement ».");
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer: await ensureCustomer(user),
    client_reference_id: user.id,
    line_items: [{ price: priceFor(plan), quantity: 1 }],
    subscription_data: { metadata: { userId: user.id, plan } },
    allow_promotion_codes: true,
    locale: "fr",
    success_url: `${APP()}/app/billing?paid=1`,
    cancel_url: `${APP()}/app/billing`,
  });
  return session.url!;
}

/** Espace client Stripe : changer de plan, de carte, résilier, télécharger les factures. */
export async function portalUrl(user: User) {
  if (!user.stripeCustomerId) throw new HttpError(400, "Aucun abonnement par carte");
  const s = await stripe().billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: `${APP()}/app/billing`,
    locale: "fr",
    ...(process.env.STRIPE_PORTAL_CONFIG ? { configuration: process.env.STRIPE_PORTAL_CONFIG } : {}),
  });
  return s.url;
}

export async function setCancelAtPeriodEnd(user: User, cancel: boolean) {
  if (!user.stripeSubscriptionId) return false;
  await stripe().subscriptions.update(user.stripeSubscriptionId, { cancel_at_period_end: cancel });
  await prisma.user.update({ where: { id: user.id }, data: { cancelAtPeriodEnd: cancel } });
  return true;
}

async function userForCustomer(customer: Stripe.Customer | Stripe.DeletedCustomer | string | null, metaUserId?: string | null) {
  const cid = idOf(customer as any);
  if (cid) {
    const u = await prisma.user.findUnique({ where: { stripeCustomerId: cid } });
    if (u) return u;
  }
  if (metaUserId) {
    const u = await prisma.user.findUnique({ where: { id: metaUserId } });
    if (u && cid && !u.stripeCustomerId) return prisma.user.update({ where: { id: u.id }, data: { stripeCustomerId: cid } });
    return u;
  }
  return null;
}

/** Synchronise plan / statut / période depuis un objet Subscription. */
async function syncSubscription(sub: Stripe.Subscription) {
  const user = await userForCustomer(sub.customer, sub.metadata?.userId);
  if (!user) return logError("stripe", "Abonnement sans utilisateur", { sub: sub.id });
  const plan = planFromPrice(sub.items.data[0]?.price?.id);
  const live = ["active", "trialing", "past_due"].includes(sub.status);
  const newPlan: PlanId = live && plan ? plan : "FREE";

  // Passage à un plan supérieur en cours de mois : on ajoute la différence de crédits
  const oldPlan = user.plan as PlanId;
  if (live && plan && oldPlan !== "FREE" && oldPlan !== plan && user.stripeSubscriptionId === sub.id) {
    const diff = PLANS[plan].monthlyCredits - PLANS[oldPlan].monthlyCredits;
    if (diff > 0) await addCredits(user.id, diff, "SUBSCRIPTION", `upgrade:${sub.id}:${oldPlan}->${plan}`);
  }
  await prisma.user.update({
    where: { id: user.id },
    data: {
      stripeSubscriptionId: sub.status === "canceled" ? null : sub.id,
      subscriptionStatus: sub.status,
      cancelAtPeriodEnd: sub.cancel_at_period_end,
      currentPeriodEnd: new Date(sub.current_period_end * 1000),
      plan: newPlan,
    },
  });
}

async function recordInvoice(userId: string, inv: Stripe.Invoice) {
  const data = {
    amountCents: inv.amount_paid || inv.amount_due,
    currency: inv.currency.toUpperCase(),
    status: inv.status ?? "unknown",
    hostedUrl: inv.hosted_invoice_url ?? null,
    pdfUrl: inv.invoice_pdf ?? null,
    description: inv.lines.data[0]?.description ?? "Abonnement",
  };
  await prisma.invoice.upsert({
    where: { externalId: inv.id },
    create: { userId, provider: "stripe", externalId: inv.id, number: inv.number ?? inv.id, ...data },
    update: data,
  });
}

/** Point d'entrée du webhook. Idempotent (chaque événement n'est traité qu'une fois). */
export async function handleStripeEvent(event: Stripe.Event) {
  if (await prisma.webhookEvent.findUnique({ where: { id: event.id } })) return;

  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.mode === "payment" && s.payment_status === "paid" && s.metadata?.orderId)
        await markOrderPaid(s.metadata.orderId, { externalId: `stripe:${s.id}` });
      if (s.mode === "subscription" && s.client_reference_id && s.customer)
        await prisma.user.updateMany({ where: { id: s.client_reference_id, stripeCustomerId: null }, data: { stripeCustomerId: idOf(s.customer as any) } });
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
      await syncSubscription(event.data.object as Stripe.Subscription);
      break;
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const user = await userForCustomer(sub.customer, sub.metadata?.userId);
      if (user && (user.stripeSubscriptionId === sub.id || !user.stripeSubscriptionId)) {
        await prisma.user.update({ where: { id: user.id }, data: { plan: "FREE", subscriptionStatus: "canceled", stripeSubscriptionId: null, cancelAtPeriodEnd: false } });
        await sendEmail(user.email, "subscriptionExpired", templates.subscriptionExpired());
      }
      break;
    }
    case "invoice.paid": {
      const inv = event.data.object as Stripe.Invoice;
      const user = await userForCustomer(inv.customer, inv.subscription_details?.metadata?.userId);
      if (!user) break;
      await recordInvoice(user.id, inv);
      const plan = planFromPrice(inv.lines.data.find((l) => l.price)?.price?.id);
      // Crédits mensuels : à la souscription puis à chaque renouvellement automatique
      const already = await prisma.creditTransaction.findFirst({ where: { userId: user.id, reference: inv.id } });
      if (plan && !already && (inv.billing_reason === "subscription_create" || inv.billing_reason === "subscription_cycle")) {
        const reason = inv.billing_reason === "subscription_cycle" ? "RENEWAL" : "SUBSCRIPTION";
        const balance = await addCredits(user.id, PLANS[plan].monthlyCredits, reason, inv.id);
        await prisma.user.update({ where: { id: user.id }, data: { plan, subscriptionStatus: "active" } });
        await sendEmail(user.email, "orderPaid", templates.orderPaid(`Abonnement ${PLANS[plan].name}`, balance));
        await rewardReferral(user.id);
      }
      break;
    }
    case "invoice.payment_failed": {
      const inv = event.data.object as Stripe.Invoice;
      const user = await userForCustomer(inv.customer);
      if (!user) break;
      await recordInvoice(user.id, inv);
      await prisma.user.update({ where: { id: user.id }, data: { subscriptionStatus: "past_due" } });
      await sendEmail(user.email, "paymentFailed", templates.paymentFailed());
      break;
    }
  }
  await prisma.webhookEvent.create({ data: { id: event.id, type: event.type } });
}

export { STRIPE_WEBHOOK_EVENTS } from "./stripe-events";
