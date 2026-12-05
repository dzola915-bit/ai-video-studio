import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { HttpError, requireAdmin } from "@/lib/auth";
import { route } from "@/lib/http";
import { refundGeneration } from "@/lib/credits";

/** Reembolso manual de uma geração (ex.: resultado de má qualidade reclamado pelo cliente). */
export const POST = route(async (_req, { params }: { params: { id: string } }) => {
  await requireAdmin();
  const g = await prisma.generation.findUnique({ where: { id: params.id } });
  if (!g) throw new HttpError(404, "Geração não encontrada");
  if (g.status === "QUEUED" || g.status === "PROCESSING") throw new HttpError(409, "Geração em curso");
  await refundGeneration(g.id);
  return NextResponse.json({ ok: true });
});
