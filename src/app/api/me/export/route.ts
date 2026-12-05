import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { route } from "@/lib/http";

/** Portabilidade dos dados: exportação JSON de tudo o que temos sobre o utilizador. */
export const GET = route(async () => {
  const u = await requireUser({ allowSuspended: true });
  const data = await prisma.user.findUnique({
    where: { id: u.id },
    select: {
      email: true, name: true, phone: true, plan: true, credits: true, createdAt: true, termsAcceptedAt: true, marketingConsent: true,
      generations: { select: { id: true, mode: true, prompt: true, status: true, creditsCost: true, createdAt: true } },
      transactions: { select: { amount: true, reason: true, createdAt: true } },
      invoices: { select: { number: true, amountCents: true, currency: true, createdAt: true } },
      orders: { select: { kind: true, plan: true, amountEur: true, status: true, createdAt: true } },
      assets: { select: { id: true, kind: true, createdAt: true, consentConfirmed: true } },
    },
  });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="mes-donnees.json"' },
  });
});
