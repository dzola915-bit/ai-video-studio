import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, hashPassword, HttpError } from "@/lib/auth";
import { clientIp, route } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { sendEmail, templates } from "@/lib/email";
import { addCredits } from "@/lib/credits";
import { SIGNUP_BONUS } from "@/lib/plans";

const schema = z.object({
  name: z.string().trim().min(2, "Nome demasiado curto").max(80),
  email: z.string().trim().toLowerCase().email("Email inválido").max(160),
  phone: z.string().trim().regex(/^\+?[0-9 ]{9,15}$/, "Telefone inválido").optional().or(z.literal("")),
  password: z.string().min(8, "Palavra-passe: mínimo 8 caracteres").max(128)
    .regex(/[A-Za-z]/, "A palavra-passe deve conter letras").regex(/[0-9]/, "A palavra-passe deve conter números"),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: "Deve aceitar os termos e a política de privacidade" }) }),
  marketing: z.boolean().optional(),
});

export const POST = route(async (req) => {
  rateLimit(`register:${clientIp(req)}`, 5, 60 * 60 * 1000);
  const d = schema.parse(await req.json());
  if (await prisma.user.findUnique({ where: { email: d.email } })) throw new HttpError(409, "Já existe uma conta com este email");
  const verifyToken = crypto.randomBytes(32).toString("hex");
  const user = await prisma.user.create({
    data: {
      email: d.email, name: d.name, phone: d.phone || null, passwordHash: await hashPassword(d.password),
      verifyToken, termsAcceptedAt: new Date(), marketingConsent: !!d.marketing,
    },
  });
  await addCredits(user.id, SIGNUP_BONUS, "SIGNUP_BONUS");
  await sendEmail(user.email, "verify", templates.verify(verifyToken));
  await createSession(user);
  return NextResponse.json({ ok: true });
});
