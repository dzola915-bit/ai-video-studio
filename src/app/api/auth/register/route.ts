import { newReferralCode } from "@/lib/growth";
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
  name: z.string().trim().min(2, "Nom trop court").max(80),
  email: z.string().trim().toLowerCase().email("Email invalide").max(160),
  phone: z.string().trim().regex(/^\+?[0-9 ]{9,15}$/, "Téléphone invalide").optional().or(z.literal("")),
  password: z.string().min(8, "Mot de passe : 8 caractères minimum").max(128)
    .regex(/[A-Za-z]/, "Le mot de passe doit contenir des lettres").regex(/[0-9]/, "Le mot de passe doit contenir des chiffres"),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: "Vous devez accepter les conditions et la politique de confidentialité" }) }),
  marketing: z.boolean().optional(),
  ref: z.string().trim().toUpperCase().max(16).optional().nullable(),
});

export const POST = route(async (req) => {
  rateLimit(`register:${clientIp(req)}`, 5, 60 * 60 * 1000);
  const d = schema.parse(await req.json());
  if (await prisma.user.findUnique({ where: { email: d.email } })) throw new HttpError(409, "Un compte existe déjà avec cet email");
  const verifyToken = crypto.randomBytes(32).toString("hex");
  const parrain = d.ref ? await prisma.user.findUnique({ where: { referralCode: d.ref }, select: { id: true, status: true } }) : null;
  const user = await prisma.user.create({
    data: {
      email: d.email, name: d.name, phone: d.phone || null, passwordHash: await hashPassword(d.password),
      verifyToken, termsAcceptedAt: new Date(), marketingConsent: !!d.marketing,
      referralCode: newReferralCode(), referredById: parrain?.status === "ACTIVE" ? parrain.id : null,
    },
  });
  await addCredits(user.id, SIGNUP_BONUS, "SIGNUP_BONUS");
  await sendEmail(user.email, "verify", templates.verify(verifyToken));
  await createSession(user);
  return NextResponse.json({ ok: true });
});
