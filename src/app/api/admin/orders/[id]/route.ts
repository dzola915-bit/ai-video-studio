import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { route } from "@/lib/http";
import { markOrderPaid } from "@/lib/payments";

/** Validação manual: o admin confirma que o dinheiro chegou à conta bancária. */
export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const admin = await requireAdmin();
  const { action } = z.object({ action: z.enum(["confirm", "reject"]) }).parse(await req.json());
  if (action === "confirm") await markOrderPaid(params.id, { confirmedBy: admin.email });
  else await prisma.paymentOrder.updateMany({ where: { id: params.id, status: "PENDING" }, data: { status: "CANCELED", confirmedBy: admin.email } });
  return NextResponse.json({ ok: true });
});
