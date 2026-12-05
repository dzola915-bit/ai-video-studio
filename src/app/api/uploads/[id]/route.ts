import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { HttpError, requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { readFile } from "@/lib/storage";

export const GET = route(async (_req, { params }: { params: { id: string } }) => {
  const user = await requireUser({ allowSuspended: true });
  const a = await prisma.asset.findUnique({ where: { id: params.id } });
  if (!a || (a.userId !== user.id && user.role !== "ADMIN")) throw new HttpError(404, "Ficheiro não encontrado");
  const buf = await readFile(a.storagePath);
  return new NextResponse(buf, { headers: { "Content-Type": a.mimeType, "Cache-Control": "private, max-age=3600" } });
});
