import { prisma } from "./db";
import { candidateProviders, getProvider } from "./providers";
import { ProviderError } from "./providers/types";
import { MOCK_PREFIX } from "./providers/mock";
import { refundGeneration } from "./credits";
import { logError } from "./errors";
import { deleteFile, readFile, saveFile } from "./storage";
import { addWatermark } from "./watermark";
import { sendEmail, templates } from "./email";
import { LOW_CREDITS_THRESHOLD, type ModeId } from "./plans";
import type { Generation } from "@prisma/client";

const MAX_ATTEMPTS = 3;
const JOB_TIMEOUT_MS = 20 * 60 * 1000; // une génération ne peut pas dépasser 20 min
const LOCK_MS = 60 * 1000;

/** Verrou optimiste : empêche deux workers de traiter la même génération. */
async function lock(id: string) {
  const now = new Date();
  const r = await prisma.generation.updateMany({
    where: { id, OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] },
    data: { lockedUntil: new Date(now.getTime() + LOCK_MS) },
  });
  return r.count === 1;
}
const unlock = (id: string) => prisma.generation.update({ where: { id }, data: { lockedUntil: null } });

async function imageDataUri(g: Generation) {
  if (!g.assetId) return undefined;
  const a = await prisma.asset.findUnique({ where: { id: g.assetId } });
  if (!a) return undefined;
  const buf = await readFile(a.storagePath);
  return `data:${a.mimeType};base64,${buf.toString("base64")}`;
}

/** Envoie une génération QUEUED au meilleur fournisseur disponible (avec bascule automatique). */
async function submit(g: Generation) {
  const params = JSON.parse(g.params) as { duration: number; aspect: string };
  const img = await imageDataUri(g);
  const input = { mode: g.mode as ModeId, prompt: g.finalPrompt, userPrompt: g.prompt, duration: params.duration, aspect: params.aspect, imageDataUri: img };
  const tried: string[] = g.provider ? g.provider.split(">") : [];
  const candidates = candidateProviders(input).filter((p) => !tried.includes(p.id));

  if (candidates.length === 0) return fail(g, "Aucun fournisseur vidéo disponible pour cette demande.");

  for (const p of candidates) {
    try {
      const { jobId } = await p.submit(input);
      await prisma.generation.update({
        where: { id: g.id },
        data: {
          status: "PROCESSING", provider: [...tried, p.id].join(">"), providerJobId: jobId, startedAt: new Date(),
          attempts: { increment: 1 }, providerCostUsd: p.estimateCostUsd(input), error: null,
        },
      });
      return;
    } catch (e) {
      await logError(`provider:${p.id}`, e, { generationId: g.id, phase: "submit" }, g.userId);
      // on passe au fournisseur suivant (failover)
    }
  }
  const attempts = g.attempts + 1;
  if (attempts >= MAX_ATTEMPTS) return fail(g, "Tous les fournisseurs ont échoué. Crédits remboursés.");
  await prisma.generation.update({ where: { id: g.id }, data: { attempts } }); // réessai au prochain cycle
}

/** Interroge le fournisseur pour une génération PROCESSING. */
async function poll(g: Generation) {
  const p = g.provider ? getProvider(g.provider.split(">").pop()!) : undefined;
  if (!p || !g.providerJobId) return fail(g, "Fournisseur introuvable");
  if (g.startedAt && Date.now() - g.startedAt.getTime() > JOB_TIMEOUT_MS) return fail(g, "Délai de génération dépassé");

  let s;
  try {
    s = await p.status(g.providerJobId);
  } catch (e) {
    await logError(`provider:${p.id}`, e, { generationId: g.id, phase: "poll" }, g.userId);
    if (e instanceof ProviderError && !e.retryable) return fail(g, e.message);
    return; // erreur réseau transitoire : on réessaiera
  }
  if (s.state === "pending") return;
  if (s.state === "failed") {
    await logError(`provider:${p.id}`, s.error, { generationId: g.id, phase: "result" }, g.userId);
    // Bascule vers un autre fournisseur si possible
    if (g.attempts < MAX_ATTEMPTS) {
      const tried = g.provider!.split(">");
      const others = candidateProviders({ mode: g.mode as ModeId, imageDataUri: g.assetId ? "x" : undefined }).filter((x) => !tried.includes(x.id));
      if (others.length) {
        await prisma.generation.update({ where: { id: g.id }, data: { status: "QUEUED", providerJobId: null, error: s.error } });
        return;
      }
    }
    return fail(g, s.error);
  }
  await complete(g, s.videoUrl);
}

/** Rapatrie la vidéo (les URL fournisseur expirent) puis notifie l'utilisateur. */
async function complete(g: Generation, url: string) {
  let videoPath: string | null = null;
  try {
    let buf: Buffer;
    if (url.startsWith(MOCK_PREFIX)) {
      // Simulation : la vidéo est déjà dans le stockage (chemin contrôlé, jamais fourni par l'utilisateur)
      const rel = url.slice(MOCK_PREFIX.length);
      if (!/^mock\/mock_\d+_[a-z0-9]+\.mp4$/.test(rel)) throw new Error("Chemin de simulation invalide");
      buf = await readFile(rel);
      await deleteFile(rel);
    } else {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Téléchargement HTTP ${res.status}`);
      buf = Buffer.from(await res.arrayBuffer());
    }
    if (buf.length > 500 * 1024 * 1024) throw new Error("Vidéo trop volumineuse");
    videoPath = await saveFile(`videos/${g.userId}/${g.id}.mp4`, buf);
    // Plan d'essai : filigrane (les abonnés téléchargent sans filigrane)
    const owner = await prisma.user.findUnique({ where: { id: g.userId }, select: { plan: true } });
    if (owner?.plan === "FREE" && !(await addWatermark(videoPath))) await logError("job:watermark", "Filigrane non appliqué", { generationId: g.id }, g.userId);
  } catch (e) {
    await logError("job:download", e, { generationId: g.id, url }, g.userId);
  }
  const done = await prisma.generation.update({
    where: { id: g.id },
    data: { status: "SUCCEEDED", videoPath, remoteVideoUrl: url, completedAt: new Date(), error: null },
    include: { user: true },
  });
  await sendEmail(done.user.email, "generationDone", templates.generationDone(g.id, g.prompt));
  await prisma.generation.update({ where: { id: g.id }, data: { notifiedAt: new Date() } });
  await checkLowCredits(done.userId);
}

async function fail(g: Generation, error: string) {
  const r = await prisma.generation.update({
    where: { id: g.id },
    data: { status: "FAILED", error: error.slice(0, 500), completedAt: new Date() },
    include: { user: true },
  });
  await refundGeneration(g.id); // jamais de crédits perdus sur un échec
  await sendEmail(r.user.email, "generationFailed", templates.generationFailed(g.prompt));
}

export async function checkLowCredits(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u || u.credits > LOW_CREDITS_THRESHOLD || u.lowCreditsNotifiedAt) return;
  await sendEmail(u.email, "lowCredits", templates.lowCredits(u.credits));
  await prisma.user.update({ where: { id: userId }, data: { lowCreditsNotifiedAt: new Date() } });
}

export async function processGeneration(id: string) {
  if (!(await lock(id))) return;
  try {
    const g = await prisma.generation.findUnique({ where: { id } });
    if (!g) return;
    if (g.status === "QUEUED") await submit(g);
    else if (g.status === "PROCESSING") await poll(g);
  } catch (e) {
    await logError("job", e, { generationId: id });
  } finally {
    await unlock(id).catch(() => {});
  }
}

/** Un cycle du worker : traite toutes les générations actives. */
export async function processPendingJobs(limit = 25) {
  const pending = await prisma.generation.findMany({
    where: { status: { in: ["QUEUED", "PROCESSING"] } },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true },
  });
  for (const { id } of pending) await processGeneration(id);
  return pending.length;
}
