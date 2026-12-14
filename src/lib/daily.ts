import { prisma } from "./db";
import { runBillingMaintenance } from "./payments";
import { runEngagement } from "./growth";
import { checkLowCredits } from "./jobs";
import { sendEmail, templates } from "./email";
import { LOW_CREDITS_THRESHOLD, fmtEur } from "./plans";
import { deleteFile } from "./storage";

/** Tarefa diária: faturação, alertas de créditos, limpeza e relatório para o admin. */
export async function runDaily() {
  const since = new Date(Date.now() - 86_400_000);
  const billing = await runBillingMaintenance();
  const engagement = await runEngagement();

  const low = await prisma.user.findMany({ where: { credits: { lte: LOW_CREDITS_THRESHOLD }, lowCreditsNotifiedAt: null, plan: { not: "FREE" } }, select: { id: true } });
  for (const u of low) await checkLowCredits(u.id);

  // Minimização de dados: imagens não utilizadas há mais de 30 dias são apagadas
  const stale = await prisma.asset.findMany({ where: { createdAt: { lt: new Date(Date.now() - 30 * 86_400_000) }, generations: { none: {} } } });
  for (const a of stale) {
    await deleteFile(a.storagePath);
    await prisma.asset.delete({ where: { id: a.id } });
  }

  const [signups, gens, failed, revenue, cost, errors, pending] = await Promise.all([
    prisma.user.count({ where: { createdAt: { gte: since } } }),
    prisma.generation.count({ where: { createdAt: { gte: since } } }),
    prisma.generation.count({ where: { createdAt: { gte: since }, status: "FAILED" } }),
    prisma.paymentOrder.aggregate({ where: { paidAt: { gte: since }, status: "PAID" }, _sum: { amountEur: true } }),
    prisma.generation.aggregate({ where: { completedAt: { gte: since }, status: "SUCCEEDED" }, _sum: { providerCostUsd: true } }),
    prisma.errorLog.count({ where: { createdAt: { gte: since } } }),
    prisma.paymentOrder.count({ where: { status: "PENDING", provider: "manual" } }),
  ]);
  const report = {
    "Nouvelles inscriptions": signups, "Générations": gens, "Échecs": failed,
    "Revenus": fmtEur(revenue._sum.amountEur ?? 0), "Coût API (USD)": (cost._sum.providerCostUsd ?? 0).toFixed(2),
    "Erreurs techniques": errors, "Paiements à confirmer": pending,
    "Rappels de renouvellement": billing.remindersSent, "Plans expirés": billing.expiredPlans,
    "Images supprimées (30 j)": stale.length,
    "Emails « 1re vidéo »": engagement.firstVideo, "Offres de bienvenue": engagement.offers,
  };
  if (process.env.ADMIN_REPORT_EMAIL) await sendEmail(process.env.ADMIN_REPORT_EMAIL, "adminReport", templates.adminReport(report));
  return report;
}
