import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { HttpError, requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { validateImage } from "@/lib/upload";
import { saveFile } from "@/lib/storage";

export const POST = route(async (req) => {
  const user = await requireUser();
  rateLimit(`upload:${user.id}`, 30, 60 * 60 * 1000);
  const form = await req.formData();
  const file = form.get("file");
  const kind = String(form.get("kind") ?? "IMAGE");
  const consent = form.get("consent") === "true";
  if (!(file instanceof File)) throw new HttpError(400, "Aucun fichier reçu");
  if (!["PRODUCT", "PERSON", "IMAGE"].includes(kind)) throw new HttpError(400, "Type invalide");
  // Nunca utilizar uma foto sem que o cliente confirme ter os direitos / o consentimento da pessoa
  if (!consent) throw new HttpError(400, "Confirmez que vous avez les droits sur cette image et le consentement des personnes visibles");

  const buf = Buffer.from(await file.arrayBuffer());
  const info = validateImage(buf);
  const asset = await prisma.asset.create({
    data: { userId: user.id, kind, storagePath: "pending", mimeType: info.mime, sizeBytes: buf.length, width: info.width, height: info.height, sha256: info.sha256, consentConfirmed: true },
  });
  const path = await saveFile(`uploads/${user.id}/${asset.id}.${info.ext}`, buf);
  await prisma.asset.update({ where: { id: asset.id }, data: { storagePath: path } });
  return NextResponse.json({ id: asset.id, url: `/api/uploads/${asset.id}`, width: info.width, height: info.height });
});
