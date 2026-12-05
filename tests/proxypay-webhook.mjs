// Simule un callback ProxyPay signé. Serveur lancé avec PROXYPAY_API_KEY=testkey PROXYPAY_ENTITY_ID=99999
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const u = await prisma.user.create({ data: { email: `pp${Date.now()}@ex.com`, passwordHash: "x", plan: "FREE" } });
const ref = String(crypto.randomInt(100000000, 999999999));
const o = await prisma.paymentOrder.create({ data: { userId: u.id, provider: "proxypay", kind: "SUBSCRIPTION", plan: "STARTER", amountKz: 15000, entity: "99999", reference: ref, expiresAt: new Date(Date.now() + 86400000) } });
const send = (amount) => {
  const body = JSON.stringify({ id: Date.now(), reference_id: ref, amount: amount.toFixed(2), custom_fields: { order_id: o.id } });
  return fetch("http://localhost:3000/api/webhooks/proxypay", { method: "POST", body, headers: { "content-type": "application/json", "x-signature": crypto.createHmac("sha256", "testkey").update(body).digest("hex") } });
};
let r = await send(5000);
let user = await prisma.user.findUnique({ where: { id: u.id } });
console.log(r.status, user.plan === "FREE" ? "✅ montant insuffisant refusé" : "❌ montant insuffisant accepté");
r = await send(15000);
user = await prisma.user.findUnique({ where: { id: u.id } });
console.log(r.status, user.plan === "STARTER" && user.credits === 200 ? "✅ paiement Multicaixa → plan Starter + 200 crédits" : "❌ " + JSON.stringify(user));
await prisma.$disconnect();
