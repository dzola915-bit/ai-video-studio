import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, hashPassword, HttpError, requireUser, verifyPassword } from "@/lib/auth";
import { route } from "@/lib/http";

const schema = z.object({ current: z.string().min(1), next: z.string().min(8, "8 caractères minimum").max(128).regex(/[0-9]/, "Doit contenir des chiffres") });

export const POST = route(async (req) => {
  const u = await requireUser();
  const d = schema.parse(await req.json());
  if (!(await verifyPassword(d.current, u.passwordHash))) throw new HttpError(401, "Mot de passe actuel incorrect");
  // sessionVersion+1 → desliga todas as outras sessões
  const updated = await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(d.next), sessionVersion: { increment: 1 } } });
  await createSession(updated);
  return NextResponse.json({ ok: true });
});
