import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { setCancelAtPeriodEnd } from "@/lib/stripe-billing";

/** Résilier / reprendre le renouvellement : le plan reste actif jusqu'à la fin de la période payée. */
export const POST = route(async (req) => {
  const user = await requireUser();
  if (user.plan === "FREE") throw new HttpError(400, "Aucun abonnement actif");
  const { cancel } = z.object({ cancel: z.boolean() }).parse(await req.json());
  if (await setCancelAtPeriodEnd(user, cancel)) return NextResponse.json({ ok: true }); // abonnement Stripe
  await prisma.user.update({ where: { id: user.id }, data: { cancelAtPeriodEnd: cancel } });
  if (cancel) await prisma.paymentOrder.updateMany({ where: { userId: user.id, kind: "SUBSCRIPTION", status: "PENDING" }, data: { status: "CANCELED" } });
  return NextResponse.json({ ok: true });
});
