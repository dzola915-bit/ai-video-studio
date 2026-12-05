import fs from "node:fs/promises";
import path from "node:path";
import { env } from "./env";

// Stockage local hors du dossier public (fichiers servis uniquement via routes authentifiées).
// En production multi-instance : remplacer par S3/R2 (même interface).
const root = () => path.resolve(env.storageDir);

function safe(rel: string) {
  const p = path.resolve(root(), rel);
  if (!p.startsWith(root() + path.sep)) throw new Error("Chemin invalide");
  return p;
}

export async function saveFile(rel: string, data: Buffer | Uint8Array) {
  const p = safe(rel);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, data);
  return rel;
}
export const readFile = (rel: string) => fs.readFile(safe(rel));
export async function deleteFile(rel: string) {
  await fs.rm(safe(rel), { force: true });
}
export async function fileSize(rel: string) {
  return (await fs.stat(safe(rel))).size;
}
export const absPath = safe;
