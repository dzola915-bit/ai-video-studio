import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, requireAdmin } from "@/lib/auth";
import { route } from "@/lib/http";
import { addCredits } from "@/lib/credits";

const schema = z.object({
  action: z.enum(["suspend", "unsuspend", "credits", "setPlan", "makeAdmin", "verifyEmail"]),
  reason: z.string().max(300).optional(),
  amount: z.number().int().min(-100000).max(100000).optional(),
  plan: z.enum(["FREE", "STARTER", "PRO", "BUSINESS"]).optional(),
  days: z.number().int().min(1).max(366).optional(),
});

export const PATCH = route(async (req, { params }: { params: { id: string } }) => {
  const admin = await requireAdmin();
  const d = schema.parse(await req.json());
  const u = await prisma.user.findUnique({ where: { id: params.id } });
  if (!u) throw new HttpError(404, "Utilisateur introuvable");
  if (u.id === admin.id && d.action === "suspend") throw new HttpError(400, "Vous ne pouvez pas suspendre votre propre compte");
  switch (d.action) {
    case "suspend":
      // sessionVersion+1 → desligado imediatamente; gerações em curso continuam (já pagas)
      await prisma.user.update({ where: { id: u.id }, data: { status: "SUSPENDED", suspendedReason: d.reason ?? "Fraude / abus", sessionVersion: { increment: 1 } } });
      break;
    case "unsuspend":
      await prisma.user.update({ where: { id: u.id }, data: { status: "ACTIVE", suspendedReason: null } });
      break;
    case "credits":
      if (!d.amount) throw new HttpError(400, "Montant obligatoire");
      await addCredits(u.id, d.amount, "ADMIN_ADJUST", `admin:${admin.email}${d.reason ? ` – ${d.reason}` : ""}`);
      break;
    case "setPlan":
      await prisma.user.update({
        where: { id: u.id },
        data: { plan: d.plan ?? "FREE", subscriptionStatus: d.plan === "FREE" ? null : "active", currentPeriodEnd: d.plan === "FREE" ? null : new Date(Date.now() + (d.days ?? 30) * 86400000) },
      });
      break;
    case "makeAdmin":
      await prisma.user.update({ where: { id: u.id }, data: { role: u.role === "ADMIN" ? "USER" : "ADMIN", sessionVersion: { increment: 1 } } });
      break;
    case "verifyEmail":
      await prisma.user.update({ where: { id: u.id }, data: { emailVerified: new Date(), verifyToken: null } });
      break;
  }
  return NextResponse.json({ ok: true });
});
