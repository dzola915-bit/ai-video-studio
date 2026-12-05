import { prisma } from "./db";
import { HttpError } from "./auth";

/**
 * Débit atomique : la mise à jour n'a lieu QUE si le solde est suffisant
 * (UPDATE ... WHERE credits >= cost). Impossible de passer en négatif même
 * avec des requêtes concurrentes.
 */
export async function debitCredits(userId: string, amount: number, reference: string) {
  return prisma.$transaction(async (tx) => {
    const res = await tx.user.updateMany({
      where: { id: userId, credits: { gte: amount }, status: "ACTIVE" },
      data: { credits: { decrement: amount } },
    });
    if (res.count !== 1) throw new HttpError(402, "Crédits insuffisants. Rechargez ou changez de plan.");
    const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { credits: true } });
    await tx.creditTransaction.create({
      data: { userId, amount: -amount, balanceAfter: u.credits, reason: "GENERATION", reference },
    });
    return u.credits;
  });
}

export async function addCredits(userId: string, amount: number, reason: string, reference?: string) {
  return prisma.$transaction(async (tx) => {
    const u = await tx.user.update({
      where: { id: userId },
      data: { credits: { increment: amount }, ...(amount > 0 ? { lowCreditsNotifiedAt: null } : {}) },
      select: { credits: true },
    });
    if (u.credits < 0) throw new HttpError(400, "Le solde ne peut pas devenir négatif");
    await tx.creditTransaction.create({ data: { userId, amount, balanceAfter: u.credits, reason, reference } });
    return u.credits;
  });
}

/** Remboursement idempotent d'une génération échouée. */
export async function refundGeneration(generationId: string) {
  return prisma.$transaction(async (tx) => {
    const res = await tx.generation.updateMany({ where: { id: generationId, refunded: false }, data: { refunded: true } });
    if (res.count !== 1) return;
    const g = await tx.generation.findUniqueOrThrow({ where: { id: generationId } });
    const u = await tx.user.update({ where: { id: g.userId }, data: { credits: { increment: g.creditsCost } }, select: { credits: true } });
    await tx.creditTransaction.create({
      data: { userId: g.userId, amount: g.creditsCost, balanceAfter: u.credits, reason: "REFUND", reference: generationId },
    });
  });
}
