// Configure Stripe automatiquement (idempotent : relançable sans doublons).
// Usage : STRIPE_SECRET_KEY=sk_... APP_URL=https://votre-domaine npm run stripe:setup
// Crée : 3 produits + prix mensuels, l'espace client (portail) et le webhook. Affiche les lignes à coller dans .env.
import Stripe from "stripe";
import { PLANS, PAID_PLANS } from "../src/lib/plans";
import { STRIPE_WEBHOOK_EVENTS } from "../src/lib/stripe-events";

const key = process.env.STRIPE_SECRET_KEY;
const app = process.env.APP_URL;
if (!key) throw new Error("STRIPE_SECRET_KEY manquant");
if (!app?.startsWith("https://")) throw new Error("APP_URL doit être l'adresse https de votre site");
const stripe = new Stripe(key);

async function main() {
  const env: Record<string, string> = {};
  const priceIds: Record<string, string> = {};

  for (const id of PAID_PLANS) {
    const plan = PLANS[id];
    const lookup = `avs_${id.toLowerCase()}_monthly_${plan.priceEur}`;
    const existing = await stripe.prices.list({ lookup_keys: [lookup], expand: ["data.product"] });
    let price = existing.data[0];
    if (!price) {
      const product = await stripe.products.create({ name: `AI Video Studio – ${plan.name}`, description: `${plan.monthlyCredits} crédits par mois` });
      price = await stripe.prices.create({
        product: product.id, currency: "eur", unit_amount: plan.priceEur * 100,
        recurring: { interval: "month" }, lookup_key: lookup, tax_behavior: "inclusive",
      });
      console.log(`✅ Plan ${plan.name} créé (${plan.priceEur} €/mois)`);
    } else console.log(`↺ Plan ${plan.name} déjà présent`);
    env[`STRIPE_PRICE_${id}`] = price.id;
    priceIds[id] = price.id;
  }

  // Espace client : résiliation en fin de période, changement de plan, carte, factures
  const products: Stripe.BillingPortal.ConfigurationCreateParams.Features.SubscriptionUpdate.Product[] = [];
  for (const id of PAID_PLANS) {
    const p = await stripe.prices.retrieve(priceIds[id]);
    products.push({ product: String(p.product), prices: [p.id] });
  }
  const portal = await stripe.billingPortal.configurations.create({
    business_profile: { headline: "Gérez votre abonnement AI Video Studio", privacy_policy_url: `${app}/legal/confidentialite`, terms_of_service_url: `${app}/legal/cgv` },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["email", "address", "name"] },
      subscription_cancel: { enabled: true, mode: "at_period_end", cancellation_reason: { enabled: true, options: ["too_expensive", "unused", "missing_features", "other"] } },
      subscription_update: { enabled: true, default_allowed_updates: ["price"], products, proration_behavior: "create_prorations" },
    },
  });
  env.STRIPE_PORTAL_CONFIG = portal.id;
  console.log("✅ Espace client configuré");

  // Code de bienvenue : −30 % sur le premier mois (envoyé aux comptes d'essai ayant accepté les offres)
  const CODE = "BIENVENUE30";
  const existingCode = await stripe.promotionCodes.list({ code: CODE, limit: 1 });
  if (!existingCode.data.length) {
    const coupon = await stripe.coupons.create({ percent_off: 30, duration: "once", name: "Bienvenue −30 %" });
    await stripe.promotionCodes.create({ coupon: coupon.id, code: CODE, restrictions: { first_time_transaction: true } });
    console.log(`✅ Code promo ${CODE} créé (−30 % le 1er mois)`);
  } else console.log(`↺ Code promo ${CODE} déjà présent`);
  env.WELCOME_PROMO_CODE = CODE;

  const url = `${app}/api/webhooks/stripe`;
  const hooks = await stripe.webhookEndpoints.list({ limit: 100 });
  for (const h of hooks.data.filter((h) => h.url === url)) await stripe.webhookEndpoints.del(h.id);
  const hook = await stripe.webhookEndpoints.create({ url, enabled_events: [...STRIPE_WEBHOOK_EVENTS], api_version: "2024-06-20" });
  env.STRIPE_WEBHOOK_SECRET = hook.secret!;
  console.log(`✅ Webhook créé → ${url}`);

  console.log("\n──── Copiez ces lignes dans votre fichier .env ────");
  for (const [k, v] of Object.entries(env)) console.log(`${k}=${v}`);
}
main().catch((e) => { console.error("❌", e.message); process.exit(1); });
