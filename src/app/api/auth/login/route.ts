import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, hashPassword, HttpError, verifyPassword } from "@/lib/auth";
import { clientIp, route } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";

const schema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(128) });
let dummyHash: Promise<string> | null = null;

export const POST = route(async (req) => {
  const d = schema.parse(await req.json());
  rateLimit(`login:${clientIp(req)}`, 10, 15 * 60 * 1000);
  rateLimit(`login:${d.email}`, 8, 15 * 60 * 1000);
  const user = await prisma.user.findUnique({ where: { email: d.email } });
  // comparação mesmo sem utilizador → tempo de resposta constante (anti-enumeração)
  const ok = await verifyPassword(d.password, user?.passwordHash ?? (await (dummyHash ??= hashPassword("x"))));
  if (!user || !ok) throw new HttpError(401, "Email ou mot de passe incorrect");
  if (user.status === "SUSPENDED") throw new HttpError(403, "Compte suspendu. Contactez le support.");
  await createSession(user);
  return NextResponse.json({ ok: true, role: user.role });
});
