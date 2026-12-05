import fs from "node:fs";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { HttpError, requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { absPath, fileSize } from "@/lib/storage";

export const GET = route(async (req, { params }: { params: { id: string } }) => {
  const user = await requireUser({ allowSuspended: true });
  const g = await prisma.generation.findUnique({ where: { id: params.id } });
  if (!g || (g.userId !== user.id && user.role !== "ADMIN") || g.status !== "SUCCEEDED") throw new HttpError(404, "Vídeo não encontrado");
  const download = new URL(req.url).searchParams.has("download");
  if (!g.videoPath) {
    if (!g.remoteVideoUrl) throw new HttpError(404, "Vídeo indisponível");
    return NextResponse.redirect(g.remoteVideoUrl);
  }
  const size = await fileSize(g.videoPath);
  const headers: Record<string, string> = {
    "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=86400",
    ...(download ? { "Content-Disposition": `attachment; filename="video-${g.id}.mp4"` } : {}),
  };
  // Suporte a Range → leitura fluida no leitor de vídeo (iOS exige)
  const range = req.headers.get("range");
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    const start = m?.[1] ? Number(m[1]) : 0;
    const end = m?.[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const stream = Readable.toWeb(fs.createReadStream(absPath(g.videoPath), { start, end })) as ReadableStream;
    return new NextResponse(stream, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  const stream = Readable.toWeb(fs.createReadStream(absPath(g.videoPath))) as ReadableStream;
  return new NextResponse(stream, { headers: { ...headers, "Content-Length": String(size) } });
});
