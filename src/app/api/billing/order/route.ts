import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { createOrder, instructions, stripeCheckoutUrl } from "@/lib/payments";
import type { PlanId } from "@/lib/plans";

const schema = z.object({
  kind: z.enum(["SUBSCRIPTION", "TOPUP"]),
  plan: z.enum(["STARTER", "PRO", "BUSINESS"]).optional(),
  method: z.enum(["manual", "proxypay", "stripe"]),
});

export const POST = route(async (req) => {
  const user = await requireUser();
  rateLimit(`order:${user.id}`, 10, 60 * 60 * 1000);
  const d = schema.parse(await req.json());
  const order = await createOrder(user, d.kind, d.method, d.plan as PlanId | undefined);
  if (d.method === "stripe") return NextResponse.json({ redirect: await stripeCheckoutUrl(order, user) });
  return NextResponse.json({ orderId: order.id, instructions: instructions(order) });
});
