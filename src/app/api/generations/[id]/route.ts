import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { HttpError, requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { processGeneration } from "@/lib/jobs";
import { deleteFile } from "@/lib/storage";

async function own(id: string) {
  const user = await requireUser({ allowSuspended: true });
  const g = await prisma.generation.findUnique({ where: { id } });
  if (!g || (g.userId !== user.id && user.role !== "ADMIN")) throw new HttpError(404, "Génération introuvable");
  return g;
}

export const GET = route(async (_req, { params }: { params: { id: string } }) => {
  let g = await own(params.id);
  // Polling "preguiçoso": se o worker estiver atrasado, avançamos o trabalho aqui
  if (g.status === "QUEUED" || g.status === "PROCESSING") {
    await processGeneration(g.id);
    g = (await prisma.generation.findUnique({ where: { id: g.id } }))!;
  }
  return NextResponse.json({ id: g.id, status: g.status, error: g.error, hasVideo: !!g.videoPath || !!g.remoteVideoUrl, creditsCost: g.creditsCost });
});

export const DELETE = route(async (_req, { params }: { params: { id: string } }) => {
  const g = await own(params.id);
  if (g.status === "QUEUED" || g.status === "PROCESSING") throw new HttpError(409, "Attendez la fin de la génération");
  if (g.videoPath) await deleteFile(g.videoPath);
  await prisma.generation.delete({ where: { id: g.id } });
  return NextResponse.json({ ok: true });
});
