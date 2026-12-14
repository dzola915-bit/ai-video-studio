import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { validateImage } from "@/lib/upload";
import { saveFile } from "@/lib/storage";
import { parseProductMeta, safeGet } from "@/lib/safe-fetch";

// « Collez le lien de votre annonce » : récupère la photo, le titre et la description du produit.
const schema = z.object({
  url: z.string().trim().min(10).max(2000),
  consent: z.literal(true, { errorMap: () => ({ message: "Confirmez que vous avez les droits sur ce produit et ses photos" }) }),
});

export const POST = route(async (req) => {
  const user = await requireUser();
  rateLimit(`import:${user.id}`, 20, 60 * 60 * 1000);
  const d = schema.parse(await req.json());

  const page = await safeGet(d.url, { maxBytes: 3 * 1024 * 1024, accept: "text/html,application/xhtml+xml" });
  if (!page.type.includes("html")) throw new HttpError(400, "Ce lien n'est pas une page produit");
  const meta = parseProductMeta(page.body.toString("utf8"), page.url);
  if (!meta.image) throw new HttpError(400, "Aucune photo trouvée sur cette page. Envoyez plutôt une photo.");

  const img = await safeGet(meta.image, { maxBytes: 10 * 1024 * 1024, accept: "image/jpeg,image/png,image/webp" });
  const info = validateImage(img.body); // mêmes contrôles qu'un envoi manuel (format réel, taille, dimensions)
  const asset = await prisma.asset.create({
    data: { userId: user.id, kind: "PRODUCT", storagePath: "pending", mimeType: info.mime, sizeBytes: img.body.length, width: info.width, height: info.height, sha256: info.sha256, consentConfirmed: true },
  });
  const path = await saveFile(`uploads/${user.id}/${asset.id}.${info.ext}`, img.body);
  await prisma.asset.update({ where: { id: asset.id }, data: { storagePath: path } });
  return NextResponse.json({ id: asset.id, url: `/api/uploads/${asset.id}`, title: meta.title ?? "", description: meta.description ?? "" });
});
