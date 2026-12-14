import crypto from "node:crypto";
import { prisma } from "./db";
import { addCredits } from "./credits";
import { sendEmail, templates } from "./email";

// Croissance : parrainage + emails d'accompagnement des comptes d'essai.
export const REFERRAL_BONUS = 50;
const DAY = 86_400_000;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans caractères ambigus

export const newReferralCode = () => Array.from(crypto.randomBytes(8), (b) => ALPHABET[b % ALPHABET.length]).join("");

export async function ensureReferralCode(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { referralCode: true } });
  if (u?.referralCode) return u.referralCode;
  for (let i = 0; i < 5; i++) {
    try {
      return (await prisma.user.update({ where: { id: userId }, data: { referralCode: newReferralCode() } })).referralCode!;
    } catch { /* collision très improbable : on réessaie */ }
  }
  throw new Error("Impossible de créer le code de parrainage");
}

/** Au premier abonnement payé d'un filleul : +50 crédits pour lui et pour son parrain (une seule fois). */
export async function rewardReferral(userId: string) {
  const claimed = await prisma.user.updateMany({
    where: { id: userId, referralRewardedAt: null, referredById: { not: null } },
    data: { referralRewardedAt: new Date() },
  });
  if (claimed.count !== 1) return;
  const u = await prisma.user.findUnique({ where: { id: userId } });
  const parrain = u?.referredById ? await prisma.user.findUnique({ where: { id: u.referredById } }) : null;
  if (!u || !parrain || parrain.status !== "ACTIVE") return;
  const b1 = await addCredits(u.id, REFERRAL_BONUS, "REFERRAL", `referral:${u.id}`);
  const b2 = await addCredits(parrain.id, REFERRAL_BONUS, "REFERRAL", `referral:${u.id}`);
  await sendEmail(u.email, "referralReward", templates.referralReward(REFERRAL_BONUS, b1, false));
  await sendEmail(parrain.email, "referralReward", templates.referralReward(REFERRAL_BONUS, b2, true));
}

/** Tâche quotidienne : aider les comptes d'essai à réussir leur première vidéo, puis proposer une offre. */
export async function runEngagement() {
  const now = Date.now();
  let firstVideo = 0, offers = 0;

  // J+1 : pas encore de vidéo → email d'aide (email de service, lié au compte)
  const idle = await prisma.user.findMany({
    where: { plan: "FREE", status: "ACTIVE", role: "USER", nudgeStage: 0, emailVerified: { not: null }, createdAt: { lt: new Date(now - DAY) }, generations: { none: {} } },
    take: 500,
  });
  for (const u of idle) {
    await prisma.user.update({ where: { id: u.id }, data: { nudgeStage: 1 } });
    await sendEmail(u.email, "firstVideo", templates.firstVideo(u.credits));
    firstVideo++;
  }

  // J+4 : toujours en essai → offre de bienvenue (uniquement avec consentement marketing, RGPD)
  const promo = process.env.WELCOME_PROMO_CODE;
  const trial = await prisma.user.findMany({
    where: { plan: "FREE", status: "ACTIVE", role: "USER", nudgeStage: { lt: 2 }, marketingConsent: true, emailVerified: { not: null }, createdAt: { lt: new Date(now - 4 * DAY) } },
    take: 500,
  });
  for (const u of trial) {
    await prisma.user.update({ where: { id: u.id }, data: { nudgeStage: 2 } });
    await sendEmail(u.email, "welcomeOffer", templates.welcomeOffer(promo));
    offers++;
  }
  return { firstVideo, offers };
}
