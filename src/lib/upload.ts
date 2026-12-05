import crypto from "node:crypto";
import { HttpError } from "./auth";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Détection par signature binaire ("magic bytes") — on ne fait jamais confiance au type annoncé. */
export function sniffImage(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png" };
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

export function imageDimensions(buf: Buffer, mime: string): { width: number; height: number } | null {
  try {
    if (mime === "image/png") return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    if (mime === "image/jpeg") {
      let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xff) { i++; continue; }
        const marker = buf[i + 1];
        const len = buf.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
          return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        i += 2 + len;
      }
    }
    if (mime === "image/webp") {
      const chunk = buf.subarray(12, 16).toString("ascii");
      if (chunk === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
      if (chunk === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      if (chunk === "VP8L") {
        const b = buf.readUInt32LE(21);
        return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
      }
    }
  } catch { /* fichier tronqué */ }
  return null;
}

export function validateImage(buf: Buffer) {
  if (buf.length === 0) throw new HttpError(400, "Ficheiro vazio");
  if (buf.length > MAX_UPLOAD_BYTES) throw new HttpError(413, "Imagem demasiado pesada (máx. 10 MB)");
  const t = sniffImage(buf);
  if (!t) throw new HttpError(415, "Formato não suportado: apenas JPEG, PNG ou WEBP");
  const dim = imageDimensions(buf, t.mime);
  if (!dim || dim.width < 256 || dim.height < 256) throw new HttpError(400, "Imagem demasiado pequena (mín. 256 px)");
  if (dim.width > 8000 || dim.height > 8000) throw new HttpError(400, "Imagem demasiado grande (máx. 8000 px)");
  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
  return { ...t, ...dim, sha256 };
}
