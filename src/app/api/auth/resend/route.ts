import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { sendEmail, templates } from "@/lib/email";

export const POST = route(async () => {
  const user = await requireUser();
  if (user.emailVerified) return NextResponse.json({ ok: true });
  rateLimit(`resend:${user.id}`, 3, 60 * 60 * 1000);
  const verifyToken = crypto.randomBytes(32).toString("hex");
  await prisma.user.update({ where: { id: user.id }, data: { verifyToken } });
  await sendEmail(user.email, "verify", templates.verify(verifyToken));
  return NextResponse.json({ ok: true });
});
