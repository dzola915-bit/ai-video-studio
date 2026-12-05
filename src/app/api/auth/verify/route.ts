import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const app = process.env.APP_URL ?? new URL(req.url).origin;
  if (!/^[a-f0-9]{64}$/.test(token)) return NextResponse.redirect(`${app}/login?verify=invalid`);
  const user = await prisma.user.findUnique({ where: { verifyToken: token } });
  if (!user) return NextResponse.redirect(`${app}/login?verify=invalid`);
  await prisma.user.update({ where: { id: user.id }, data: { emailVerified: new Date(), verifyToken: null } });
  return NextResponse.redirect(`${app}/app?verified=1`);
}
