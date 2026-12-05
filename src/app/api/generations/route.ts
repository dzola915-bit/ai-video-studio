import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { debitCredits } from "@/lib/credits";
import { moderatePrompt } from "@/lib/moderation";
import { buildPrompt, PRESENTER_OPTIONS } from "@/lib/prompts";
import { ASPECTS, creditCost, DURATIONS, MODE_IDS, MODES, PLANS, type PlanId } from "@/lib/plans";
import { candidateProviders } from "@/lib/providers";
import { processGeneration } from "@/lib/jobs";

const schema = z.object({
  mode: z.enum(MODE_IDS as [string, ...string[]]),
  prompt: z.string().trim().min(5, "Décrivez la vidéo (5 caractères minimum)").max(1500),
  duration: z.number().refine((d) => (DURATIONS as readonly number[]).includes(d), "Durée invalide"),
  aspect: z.enum(ASPECTS),
  assetId: z.string().optional(),
  presenter: z.enum(PRESENTER_OPTIONS as [string, ...string[]]).optional(),
  style: z.string().trim().max(120).optional(),
  aiPersonConsent: z.boolean().optional(),
});

export const POST = route(async (req) => {
  const user = await requireUser();
  rateLimit(`gen:${user.id}`, 20, 60 * 60 * 1000);
  const d = schema.parse(await req.json());
  const mode = d.mode as keyof typeof MODES;
  const plan = PLANS[user.plan as PlanId] ?? PLANS.FREE;

  if (!user.emailVerified) throw new HttpError(403, "Confirmez votre email avant de générer des vidéos (vérifiez votre boîte mail).");
  if (d.duration > plan.maxDuration) throw new HttpError(403, "Votre plan permet des vidéos jusqu'à {max} s", { max: plan.maxDuration });
  if (mode === "HUMAN_AI_VIDEO" && !d.aiPersonConsent)
    throw new HttpError(400, "Acceptez les règles d'utilisation des personnes générées par IA");
  moderatePrompt(`${d.prompt} ${d.style ?? ""}`);

  let assetId: string | undefined;
  if (MODES[mode].needsImage) {
    if (!d.assetId) throw new HttpError(400, "Ce mode nécessite une image");
    const a = await prisma.asset.findUnique({ where: { id: d.assetId } });
    if (!a || a.userId !== user.id) throw new HttpError(404, "Image introuvable");
    if (!a.consentConfirmed) throw new HttpError(403, "Image sans autorisation d'utilisation");
    assetId = a.id;
  }
  if (candidateProviders({ mode, imageDataUri: assetId ? "x" : undefined }).length === 0)
    throw new HttpError(503, "Service de génération temporairement indisponible");

  const cost = creditCost(mode, d.duration);
  if (user.credits < cost) throw new HttpError(402, "Crédits insuffisants : cette vidéo coûte {cost} crédits, vous en avez {credits}.", { cost, credits: user.credits });

  const running = await prisma.generation.count({ where: { userId: user.id, status: { in: ["QUEUED", "PROCESSING"] } } });
  if (running >= plan.concurrent) throw new HttpError(429, "Maximum {n} générations simultanées avec votre plan", { n: plan.concurrent });

  const gen = await prisma.generation.create({
    data: {
      userId: user.id, mode, prompt: d.prompt, assetId, creditsCost: cost, status: "QUEUED",
      finalPrompt: buildPrompt(mode, { prompt: d.prompt, presenter: d.presenter, style: d.style, aspect: d.aspect }),
      params: JSON.stringify({ duration: d.duration, aspect: d.aspect, presenter: d.presenter, style: d.style }),
    },
  });
  // Débito ATÓMICO antes de qualquer chamada à API paga
  try {
    await debitCredits(user.id, cost, gen.id);
  } catch (e) {
    await prisma.generation.delete({ where: { id: gen.id } });
    throw e;
  }
  processGeneration(gen.id).catch(() => {}); // envio imediato (o worker assume se falhar)
  return NextResponse.json({ id: gen.id, cost }, { status: 201 });
});

export const GET = route(async (req) => {
  const user = await requireUser({ allowSuspended: true });
  const page = Math.max(1, Number(new URL(req.url).searchParams.get("page") ?? 1));
  const items = await prisma.generation.findMany({
    where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 24, skip: (page - 1) * 24,
    select: { id: true, mode: true, prompt: true, status: true, creditsCost: true, error: true, createdAt: true, completedAt: true, videoPath: true, assetId: true },
  });
  return NextResponse.json({ items: items.map(({ videoPath, ...g }) => ({ ...g, hasVideo: !!videoPath })) });
});
