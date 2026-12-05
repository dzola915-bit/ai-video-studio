import { HttpError } from "./auth";

// Limiteur en mémoire (fenêtre glissante). Pour plusieurs instances : remplacer par Redis/Upstash.
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) throw new HttpError(429, "Demasiados pedidos, tente daqui a pouco");
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 50_000) buckets.clear();
}
