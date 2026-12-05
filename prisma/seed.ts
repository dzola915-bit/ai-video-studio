import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "admin@example.com").toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 10) throw new Error("ADMIN_PASSWORD obrigatório (mín. 10 caracteres)");
  const admin = await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN" },
    create: { email, name: "Administrador", role: "ADMIN", passwordHash: await bcrypt.hash(password, 12), emailVerified: new Date(), termsAcceptedAt: new Date(), credits: 1000 },
  });
  console.log(`✅ Admin pronto: ${admin.email}`);
}
main().finally(() => prisma.$disconnect());
