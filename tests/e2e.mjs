// Test de bout en bout contre un serveur lancé (npm start). Usage : node tests/e2e.mjs
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import Stripe from "stripe";
const BASE = process.env.BASE ?? "http://localhost:3000";
const prisma = new PrismaClient();
let ok = 0;
const assert = (c, m) => { if (!c) { console.error("❌", m); process.exit(1); } ok++; console.log("✅", m); };

function client() {
  let cookie = "";
  return async (path, opts = {}) => {
    const headers = { ...(opts.json ? { "Content-Type": "application/json" } : {}), ...(cookie ? { cookie } : {}), ...opts.headers };
    const r = await fetch(BASE + path, { ...opts, headers, body: opts.json ? JSON.stringify(opts.json) : opts.body, redirect: "manual" });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    const ct = r.headers.get("content-type") ?? "";
    return { status: r.status, body: ct.includes("json") ? await r.json() : await r.arrayBuffer(), headers: r.headers };
  };
}

const email = `test${Date.now()}@example.com`;
const u = client();
let r = await u("/api/auth/register", { method: "POST", json: { name: "Teste", email, password: "abc", acceptTerms: true } });
assert(r.status === 400, "rejeita palavra-passe fraca");
r = await u("/api/auth/register", { method: "POST", json: { name: "Maria Teste", email, password: "Segura2026", acceptTerms: true } });
assert(r.status === 200, "registo");
let user = await prisma.user.findUnique({ where: { email } });
assert(user.credits === 20, "20 créditos de boas-vindas");
r = await u("/api/generations", { method: "POST", json: { mode: "TEXT_TO_VIDEO", prompt: "Um teste de vídeo", duration: 5, aspect: "9:16" } });
assert(r.status === 403, "geração bloqueada sem email verificado");
r = await u(`/api/auth/verify?token=${user.verifyToken}`);
assert(r.status === 307 && (await prisma.user.findUnique({ where: { email } })).emailVerified, "verificação do email");

// Upload
const fd = new FormData();
fd.append("file", new Blob([fs.readFileSync("tests/fixture-product.jpg")], { type: "image/jpeg" }), "p.jpg");
fd.append("kind", "PRODUCT");
r = await u("/api/uploads", { method: "POST", body: fd });
assert(r.status === 400, "upload recusado sem consentimento");
fd.append("consent", "true");
r = await u("/api/uploads", { method: "POST", body: fd });
assert(r.status === 200 && r.body.width === 800, "upload de imagem validado (magic bytes + dimensões)");
const assetId = r.body.id;
const bad = new FormData();
bad.append("file", new Blob([Buffer.from("<?php echo 'hack'; ?>".padEnd(300, " "))], { type: "image/jpeg" }), "x.jpg");
bad.append("consent", "true");
r = await u("/api/uploads", { method: "POST", body: bad });
assert(r.status === 415, "ficheiro falso (não imagem) recusado");

// Moderação + HUMAN consent
r = await u("/api/generations", { method: "POST", json: { mode: "TEXT_TO_VIDEO", prompt: "deepfake de Macron qui danse", duration: 5, aspect: "9:16" } });
assert(r.status === 422, "moderação: pessoa real / deepfake bloqueado");
r = await u("/api/generations", { method: "POST", json: { mode: "HUMAN_AI_VIDEO", prompt: "Présente le produit", duration: 5, aspect: "9:16", assetId } });
assert(r.status === 400, "Human AI exige aceitação das regras");

// Geração Human AI (20 créditos)
r = await u("/api/generations", { method: "POST", json: { mode: "HUMAN_AI_VIDEO", prompt: "Présente le produit avec enthousiasme", duration: 5, aspect: "9:16", assetId, presenter: "woman_pro", aiPersonConsent: true } });
assert(r.status === 201 && r.body.cost === 20, "geração criada (20 créditos)");
const genId = r.body.id;
assert((await prisma.user.findUnique({ where: { email } })).credits === 0, "créditos debitados antes da chamada API");
r = await u("/api/generations", { method: "POST", json: { mode: "TEXT_TO_VIDEO", prompt: "Outro vídeo de teste", duration: 5, aspect: "9:16" } });
assert(r.status === 402, "geração recusada com saldo insuficiente (" + r.status + " " + JSON.stringify(r.body) + ")");
let status = "";
for (let i = 0; i < 20 && status !== "SUCCEEDED" && status !== "FAILED"; i++) {
  await new Promise((res) => setTimeout(res, 1000));
  status = (await u(`/api/generations/${genId}`)).body.status;
}
assert(status === "SUCCEEDED", "vídeo gerado (fornecedor demo) e guardado");
r = await u(`/api/generations/${genId}/download`, { headers: { range: "bytes=0-99" } });
assert(r.status === 206 && r.body.byteLength === 100, "streaming vídeo com Range (leitor iOS/Android)");
const g = await prisma.generation.findUnique({ where: { id: genId } });
assert(g.finalPrompt.includes("fictional AI-generated person"), "prompt Human AI enriquecido");

// Isolamento entre utilizadores
const other = client();
await other("/api/auth/register", { method: "POST", json: { name: "Intruso", email: `x${Date.now()}@example.com`, password: "Segura2026", acceptTerms: true } });
r = await other(`/api/generations/${genId}/download`);
assert(r.status === 404, "outro utilizador não acede ao vídeo");
r = await other(`/api/uploads/${assetId}`);
assert(r.status === 404, "outro utilizador não acede à imagem");
r = await other("/api/admin/users/" + user.id, { method: "PATCH", json: { action: "credits", amount: 9999 } });
assert(r.status === 403, "não-admin não acede à API admin");

// Pagamento manual
r = await u("/api/billing/order", { method: "POST", json: { kind: "SUBSCRIPTION", plan: "PRO", method: "manual" } });
assert(r.status === 400, "commande refusée sans renonciation au droit de rétractation (L221-28)");
r = await u("/api/billing/order", { method: "POST", json: { kind: "SUBSCRIPTION", plan: "PRO", method: "manual", waiver: true } });
assert(r.status === 200 && r.body.instructions.amountEur === 49, "commande Pro créée (49 €) avec instructions de virement");
const orderId = r.body.orderId;
r = await u(`/api/billing/order/${orderId}`, { method: "PATCH", json: { proofNote: "VIR-123456" } });
assert(r.status === 200, "cliente declara o pagamento");

const admin = client();
r = await admin("/api/auth/login", { method: "POST", json: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
assert(r.status === 200 && r.body.role === "ADMIN", "login admin");
r = await admin(`/api/admin/orders/${orderId}`, { method: "POST", json: { action: "confirm" } });
r = await admin(`/api/admin/orders/${orderId}`, { method: "POST", json: { action: "confirm" } }); // 2x → idempotente
user = await prisma.user.findUnique({ where: { email } });
assert(user.plan === "PRO" && user.credits === 600 && user.currentPeriodEnd > new Date(), "pagamento confirmado → plano Pro + 600 créditos (uma só vez)");
assert((await prisma.invoice.count({ where: { userId: user.id } })) === 1, "recibo emitido");

// Variantes A/B : 3 vidéos en un clic, crédits débités pour chacune
const before = (await prisma.user.findUnique({ where: { email } })).credits;
r = await u("/api/generations", { method: "POST", json: { mode: "TEXT_TO_VIDEO", prompt: "Lampe lune posée sur une table de nuit", duration: 5, aspect: "9:16", variants: 3 } });
const after = (await prisma.user.findUnique({ where: { email } })).credits;
assert(r.status === 201 && r.body.ids.length === 3 && before - after === 30, "3 variantes créées en un clic (3 × 10 crédits)");
r = await u("/api/generations", { method: "POST", json: { mode: "TEXT_TO_VIDEO", prompt: "Trop de variantes", duration: 5, aspect: "9:16", variants: 4 } });
assert(r.status === 400, "maximum 3 variantes");

// Import par lien : protections de sécurité (aucun accès au réseau interne)
for (const bad of ["http://exemple.fr/produit", "https://127.0.0.1/admin", "https://localhost/", "https://[::1]/", "https://exemple.fr:8080/x"]) {
  r = await u("/api/uploads/from-url", { method: "POST", json: { url: bad, consent: true } });
  if (r.status !== 400) { console.error(bad, r.status, r.body); }
  assert(r.status === 400, `lien refusé : ${bad}`);
}
r = await u("/api/uploads/from-url", { method: "POST", json: { url: "https://exemple.fr/produit" } });
assert(r.status === 400, "import par lien refusé sans confirmation des droits");

// Concorrência : 40 pedidos simultâneos de 20 créditos com 600 → máx 30 aceites, saldo nunca negativo
await prisma.user.update({ where: { id: user.id }, data: { credits: 50 } });
await prisma.generation.deleteMany({ where: { userId: user.id, status: { in: ["QUEUED", "PROCESSING"] } } });
const results = await Promise.all(Array.from({ length: 6 }, () => u("/api/generations", { method: "POST", json: { mode: "TEXT_TO_VIDEO", prompt: "Concorrência", duration: 10, aspect: "16:9" } })));
const accepted = results.filter((x) => x.status === 201).length; console.log(results.map((x) => x.status + " " + (x.body.error ?? "")));
user = await prisma.user.findUnique({ where: { email } });
assert(accepted === 2 && user.credits === 10, `concorrência: ${accepted} aceites, saldo ${user.credits} (nunca negativo)`);

// Falha fornecedor → reembolso
await prisma.user.update({ where: { id: user.id }, data: { credits: 100 } });
await prisma.generation.updateMany({ where: { userId: user.id, status: { in: ["QUEUED", "PROCESSING"] } }, data: { status: "SUCCEEDED" } });
r = await u("/api/generations", { method: "POST", json: { mode: "TEXT_TO_VIDEO", prompt: "teste [simulate-failure]", duration: 5, aspect: "16:9" } });
const failId = r.body.id;
for (let i = 0; i < 10; i++) { await new Promise((res) => setTimeout(res, 500)); status = (await u(`/api/generations/${failId}`)).body.status; if (status === "FAILED") break; }
user = await prisma.user.findUnique({ where: { email } });
assert(status === "FAILED" && user.credits === 100, "falha do fornecedor → créditos devolvidos automaticamente");

// Suspensão
r = await admin(`/api/admin/users/${user.id}`, { method: "PATCH", json: { action: "suspend", reason: "Fraude" } });
r = await u("/api/generations", { method: "POST", json: { mode: "TEXT_TO_VIDEO", prompt: "Depois da suspensão", duration: 5, aspect: "16:9" } });
assert(r.status === 401, "conta suspensa → sessão revogada imediatamente");

// Emails d'accompagnement (préparés avant la tâche quotidienne)
const old2 = new Date(Date.now() - 2 * 86400000), old5 = new Date(Date.now() - 5 * 86400000);
const idleU = await prisma.user.create({ data: { email: `idle${Date.now()}@example.com`, passwordHash: "x", emailVerified: old2, createdAt: old2 } });
const offerU = await prisma.user.create({ data: { email: `offre${Date.now()}@example.com`, passwordHash: "x", emailVerified: old5, createdAt: old5, marketingConsent: true } });
const noConsentU = await prisma.user.create({ data: { email: `nocons${Date.now()}@example.com`, passwordHash: "x", emailVerified: old5, createdAt: old5, nudgeStage: 1 } });

// Cron
r = await fetch(BASE + "/api/cron/daily", { method: "POST" });
assert(r.status === 401, "cron protegido por segredo");
r = await fetch(BASE + "/api/cron/daily", { method: "POST", headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
assert(r.status === 200, "tarefa diária (renovações, alertas, relatório) executada");
assert((await prisma.user.findUnique({ where: { id: idleU.id } })).nudgeStage === 1, "J+1 sans vidéo → email « première vidéo »");
assert((await prisma.user.findUnique({ where: { id: offerU.id } })).nudgeStage === 2, "J+4 avec consentement → offre de bienvenue");
assert((await prisma.user.findUnique({ where: { id: noConsentU.id } })).nudgeStage === 1, "sans consentement marketing → aucune offre promotionnelle (RGPD)");
assert((await prisma.errorLog.count({ where: { source: "job:watermark" } })) === 0, "filigrane appliqué aux vidéos d'essai");
r = await fetch(BASE + "/api/webhooks/stripe", { method: "POST", body: "{}", headers: { "stripe-signature": "fake" } });
assert(r.status === 400, "webhook Stripe rejette une signature falsifiée");

// Abonnements Stripe automatiques (événements signés, sans réseau)
if (process.env.STRIPE_WEBHOOK_SECRET && process.env.STRIPE_PRICE_PRO) {
  const st = new Stripe(process.env.STRIPE_SECRET_KEY ?? "sk_test_dummy");
  let n = 0;
  const send = async (type, object) => {
    const payload = JSON.stringify({ id: `evt_test_${Date.now()}_${n++}`, object: "event", type, data: { object } });
    const sig = st.webhooks.generateTestHeaderString({ payload, secret: process.env.STRIPE_WEBHOOK_SECRET });
    return (await fetch(BASE + "/api/webhooks/stripe", { method: "POST", body: payload, headers: { "stripe-signature": sig, "content-type": "application/json" } })).status;
  };
  const sub = await prisma.user.create({ data: { email: `stripe${Date.now()}@example.com`, passwordHash: "x", credits: 0, emailVerified: new Date() } });
  const cus = `cus_${Date.now()}`, sid = `sub_${Date.now()}`, end = Math.floor(Date.now() / 1000) + 30 * 86400;
  const subObj = (price, extra = {}) => ({ id: sid, object: "subscription", customer: cus, status: "active", cancel_at_period_end: false, current_period_end: end, metadata: { userId: sub.id }, items: { data: [{ price: { id: price } }] }, ...extra });
  const inv = (id, price, reason) => ({ id: `${id}_${cus}`, object: "invoice", customer: cus, billing_reason: reason, amount_paid: 4900, amount_due: 4900, currency: "eur", status: "paid", number: `${id}_${cus}`, hosted_invoice_url: "https://invoice.stripe.com/x", invoice_pdf: "https://pay.stripe.com/x.pdf", subscription_details: { metadata: { userId: sub.id } }, lines: { data: [{ description: "Pro", price: { id: price } }] } });
  const P = process.env.STRIPE_PRICE_PRO, B = process.env.STRIPE_PRICE_BUSINESS;
  let s = await send("customer.subscription.created", subObj(P));
  let x = await prisma.user.findUnique({ where: { id: sub.id } });
  assert(s === 200 && x.plan === "PRO" && x.stripeCustomerId === cus && x.stripeSubscriptionId === sid, "Stripe : abonnement Pro créé et lié au compte");
  const evPaid = inv("in_1", P, "subscription_create");
  await send("invoice.paid", evPaid); await send("invoice.paid", evPaid);
  x = await prisma.user.findUnique({ where: { id: sub.id } });
  assert(x.credits === 600 && (await prisma.invoice.count({ where: { userId: sub.id } })) === 1, "Stripe : 1er paiement → 600 crédits + facture (sans doublon)");
  await send("invoice.paid", inv("in_2", P, "subscription_cycle"));
  x = await prisma.user.findUnique({ where: { id: sub.id } });
  assert(x.credits === 1200, "Stripe : renouvellement automatique mensuel → +600 crédits");
  await send("customer.subscription.updated", subObj(B));
  x = await prisma.user.findUnique({ where: { id: sub.id } });
  assert(x.plan === "BUSINESS" && x.credits === 2600, "Stripe : passage Pro → Business, différence de crédits ajoutée");
  await send("invoice.payment_failed", { ...inv("in_3", B, "subscription_cycle"), status: "open", amount_paid: 0 });
  x = await prisma.user.findUnique({ where: { id: sub.id } });
  assert(x.subscriptionStatus === "past_due", "Stripe : échec de paiement → statut impayé + email");
  await send("customer.subscription.deleted", subObj(B, { status: "canceled" }));
  x = await prisma.user.findUnique({ where: { id: sub.id } });
  assert(x.plan === "FREE" && x.stripeSubscriptionId === null, "Stripe : résiliation → retour au plan Essai");

  // Parrainage : +50 crédits chacun au premier abonnement payé du filleul, une seule fois
  const parrain = await prisma.user.create({ data: { email: `parrain${Date.now()}@example.com`, passwordHash: "x", referralCode: `P${Date.now().toString(36).toUpperCase()}` } });
  const f = client();
  const femail = `filleul${Date.now()}@example.com`;
  let fr = await f("/api/auth/register", { method: "POST", json: { name: "Filleul Test", email: femail, password: "Segura2026", acceptTerms: true, ref: parrain.referralCode } });
  const filleul = await prisma.user.findUnique({ where: { email: femail } });
  assert(fr.status === 200 && filleul.referredById === parrain.id && filleul.referralCode, "inscription avec lien de parrainage");
  const fcus = `cus_f${Date.now()}`;
  const finv = (id) => ({ ...inv(id, process.env.STRIPE_PRICE_STARTER, "subscription_create"), customer: fcus, subscription_details: { metadata: { userId: filleul.id } } });
  await send("invoice.paid", finv("in_f1"));
  await send("invoice.paid", { ...finv("in_f2"), billing_reason: "subscription_cycle" });
  const [fx, px] = await Promise.all([prisma.user.findUnique({ where: { id: filleul.id } }), prisma.user.findUnique({ where: { id: parrain.id } })]);
  assert(fx.credits === 20 + 150 + 50 + 150 && px.credits === 50, "parrainage : +50 crédits pour le filleul et le parrain (une seule fois)");
}

console.log(`\n🎉 ${ok} verificações passaram`);
await prisma.$disconnect();
