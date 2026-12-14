import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { createOrder, instructions, stripeCheckoutUrl } from "@/lib/payments";
import { subscriptionCheckoutUrl } from "@/lib/stripe-billing";
import type { PlanId } from "@/lib/plans";

const schema = z.object({
  kind: z.enum(["SUBSCRIPTION", "TOPUP"]),
  plan: z.enum(["STARTER", "PRO", "BUSINESS"]).optional(),
  method: z.enum(["manual", "stripe"]),
  waiver: z.literal(true, { errorMap: () => ({ message: "Cochez la case d'accès immédiat au service pour continuer" }) }),
});

export const POST = route(async (req) => {
  const user = await requireUser();
  rateLimit(`order:${user.id}`, 10, 60 * 60 * 1000);
  const d = schema.parse(await req.json());
  // Preuve de la renonciation expresse au droit de rétractation (contenu numérique, art. L221-28 C. conso)
  await prisma.user.update({ where: { id: user.id }, data: { withdrawalWaiverAt: new Date() } });

  if (d.method === "stripe" && d.kind === "SUBSCRIPTION") {
    if (!d.plan) throw new HttpError(400, "Plan invalide");
    return NextResponse.json({ redirect: await subscriptionCheckoutUrl(user, d.plan as PlanId) });
  }
  const order = await createOrder(user, d.kind, d.method, d.plan as PlanId | undefined);
  if (d.method === "stripe") return NextResponse.json({ redirect: await stripeCheckoutUrl(order, user) });
  return NextResponse.json({ orderId: order.id, instructions: instructions(order) });
});
