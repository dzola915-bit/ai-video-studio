import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { handleStripeEvent } from "@/lib/stripe-billing";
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
    await handleStripeEvent(event);
    return NextResponse.json({ ok: true });
  } catch (e) {
    await logError("webhook:stripe", e, { type: event.type, id: event.id });
    return NextResponse.json({ error: "processing failed" }, { status: 500 }); // Stripe réessaiera
  }
}
