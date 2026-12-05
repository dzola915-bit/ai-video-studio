import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@/lib/db";
import { stripe } from "@/lib/stripe";
import { markOrderPaid } from "@/lib/payments";
import { logError } from "@/lib/errors";

export async function POST(req: Request) {
  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, req.headers.get("stripe-signature") ?? "", process.env.STRIPE_WEBHOOK_SECRET ?? "");
  } catch (e) {
    await logError("webhook:stripe", e);
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }
  try {
    if (await prisma.webhookEvent.findUnique({ where: { id: event.id } })) return NextResponse.json({ ok: true });
    if (event.type === "checkout.session.completed") {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.payment_status === "paid" && s.metadata?.orderId) await markOrderPaid(s.metadata.orderId, { externalId: `stripe:${s.id}` });
    }
    await prisma.webhookEvent.create({ data: { id: event.id, type: event.type } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    await logError("webhook:stripe", e, { type: event.type });
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}
