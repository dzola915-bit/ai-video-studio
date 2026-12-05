import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { destroySession, HttpError, requireUser, verifyPassword } from "@/lib/auth";
import { route } from "@/lib/http";
import { deleteFile } from "@/lib/storage";

export const GET = route(async () => {
  const u = await requireUser({ allowSuspended: true });
  return NextResponse.json({
    id: u.id, email: u.email, name: u.name, phone: u.phone, role: u.role, credits: u.credits, plan: u.plan,
    emailVerified: !!u.emailVerified, currentPeriodEnd: u.currentPeriodEnd, status: u.status,
  });
});

const patch = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().regex(/^\+?[0-9 ]{9,15}$/, "Telefone inválido").or(z.literal("")).optional(),
  marketingConsent: z.boolean().optional(),
});
export const PATCH = route(async (req) => {
  const u = await requireUser();
  const d = patch.parse(await req.json());
  await prisma.user.update({ where: { id: u.id }, data: { ...d, phone: d.phone === "" ? null : d.phone } });
  return NextResponse.json({ ok: true });
});

/** Direito ao apagamento (RGPD art. 17 / Lei angolana 22/11): apaga conta, ficheiros e vídeos. */
export const DELETE = route(async (req) => {
  const u = await requireUser({ allowSuspended: true });
  const { password } = z.object({ password: z.string().min(1) }).parse(await req.json());
  if (!(await verifyPassword(password, u.passwordHash))) throw new HttpError(401, "Palavra-passe incorreta");
  const [assets, gens] = await Promise.all([
    prisma.asset.findMany({ where: { userId: u.id } }),
    prisma.generation.findMany({ where: { userId: u.id, videoPath: { not: null } } }),
  ]);
  for (const a of assets) await deleteFile(a.storagePath);
  for (const g of gens) await deleteFile(g.videoPath!);
  // Os recibos são conservados anonimizados (obrigação contabilística)
  await prisma.user.delete({ where: { id: u.id } });
  destroySession();
  return NextResponse.json({ ok: true });
});
