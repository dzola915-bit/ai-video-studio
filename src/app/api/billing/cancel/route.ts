import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, requireUser } from "@/lib/auth";
import { route } from "@/lib/http";

/** Cancelar / retomar a renovação: o plano mantém-se ativo até ao fim do período pago. */
export const POST = route(async (req) => {
  const user = await requireUser();
  if (user.plan === "FREE") throw new HttpError(400, "Nenhuma subscrição ativa");
  const { cancel } = z.object({ cancel: z.boolean() }).parse(await req.json());
  await prisma.user.update({ where: { id: user.id }, data: { cancelAtPeriodEnd: cancel } });
  if (cancel) await prisma.paymentOrder.updateMany({ where: { userId: user.id, kind: "SUBSCRIPTION", status: "PENDING" }, data: { status: "CANCELED" } });
  return NextResponse.json({ ok: true });
});
