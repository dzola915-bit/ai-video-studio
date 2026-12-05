import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { deleteReference } from "@/lib/proxypay";
import { sendEmail } from "@/lib/email";
import { fmtKz } from "@/lib/plans";

async function own(id: string) {
  const user = await requireUser();
  const o = await prisma.paymentOrder.findUnique({ where: { id } });
  if (!o || o.userId !== user.id) throw new HttpError(404, "Encomenda não encontrada");
  return { user, o };
}

/** O cliente informa que pagou (nº da transação) → acelera a validação manual. */
export const PATCH = route(async (req, { params }: { params: { id: string } }) => {
  const { user, o } = await own(params.id);
  if (o.status !== "PENDING") throw new HttpError(409, "Encomenda já processada");
  const { proofNote } = z.object({ proofNote: z.string().trim().min(3, "Indique o nº da transação").max(200) }).parse(await req.json());
  await prisma.paymentOrder.update({ where: { id: o.id }, data: { proofNote } });
  if (process.env.ADMIN_REPORT_EMAIL)
    await sendEmail(process.env.ADMIN_REPORT_EMAIL, "adminNewOrder", {
      subject: `🔔 Pagamento declarado ${o.reference ?? o.id} – ${fmtKz(o.amountKz)}`,
      html: `<p>${user.email} declara ter pago a encomenda ${o.reference ?? o.id}. Comprovativo: ${proofNote.replace(/[<>&]/g, "")}</p>`,
    });
  return NextResponse.json({ ok: true });
});

export const DELETE = route(async (_req, { params }: { params: { id: string } }) => {
  const { o } = await own(params.id);
  if (o.status !== "PENDING") throw new HttpError(409, "Encomenda já processada");
  await prisma.paymentOrder.update({ where: { id: o.id }, data: { status: "CANCELED" } });
  if (o.provider === "proxypay" && o.reference) await deleteReference(o.reference);
  return NextResponse.json({ ok: true });
});
