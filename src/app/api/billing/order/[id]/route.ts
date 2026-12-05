import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { sendEmail, templates } from "@/lib/email";

async function own(id: string) {
  const user = await requireUser();
  const o = await prisma.paymentOrder.findUnique({ where: { id } });
  if (!o || o.userId !== user.id) throw new HttpError(404, "Commande introuvable");
  return { user, o };
}

/** O cliente informa que pagou (nº da transação) → acelera a validação manual. */
export const PATCH = route(async (req, { params }: { params: { id: string } }) => {
  const { user, o } = await own(params.id);
  if (o.status !== "PENDING") throw new HttpError(409, "Commande déjà traitée");
  const { proofNote } = z.object({ proofNote: z.string().trim().min(3, "Indiquez la référence du paiement").max(200) }).parse(await req.json());
  await prisma.paymentOrder.update({ where: { id: o.id }, data: { proofNote } });
  if (process.env.ADMIN_REPORT_EMAIL)
    await sendEmail(process.env.ADMIN_REPORT_EMAIL, "adminProof", templates.adminProof(user.email, o.reference ?? o.id, o.amountEur, proofNote));
  return NextResponse.json({ ok: true });
});

export const DELETE = route(async (_req, { params }: { params: { id: string } }) => {
  const { o } = await own(params.id);
  if (o.status !== "PENDING") throw new HttpError(409, "Commande déjà traitée");
  await prisma.paymentOrder.update({ where: { id: o.id }, data: { status: "CANCELED" } });
  return NextResponse.json({ ok: true });
});
