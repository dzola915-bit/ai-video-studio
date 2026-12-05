import { prisma } from "./db";

export async function logError(source: string, err: unknown, context?: Record<string, unknown>, userId?: string) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[${source}]`, message, context ?? "");
  try {
    await prisma.errorLog.create({
      data: { source, message: message.slice(0, 2000), context: context ? JSON.stringify(context).slice(0, 4000) : null, userId },
    });
  } catch {
    /* ne jamais faire échouer l'appelant à cause du journal */
  }
}
