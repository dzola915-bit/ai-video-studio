import type { ModeId } from "../plans";

export type ProviderInput = {
  mode: ModeId;
  prompt: string;
  userPrompt?: string; // texte saisi par le client (affiché en légende par la simulation)
  duration: number; // secondes
  aspect: string; // 16:9 | 9:16 | 1:1
  imageDataUri?: string; // image de référence (data:image/...;base64) – jamais d'URL publique
};

export type ProviderStatus =
  | { state: "pending" }
  | { state: "succeeded"; videoUrl: string }
  | { state: "failed"; error: string; retryable?: boolean };

export interface VideoProvider {
  id: string;
  label: string;
  isConfigured(): boolean;
  supports(input: Pick<ProviderInput, "mode" | "imageDataUri">): boolean;
  estimateCostUsd(input: Pick<ProviderInput, "duration">): number;
  submit(input: ProviderInput): Promise<{ jobId: string }>;
  status(jobId: string): Promise<ProviderStatus>;
}

export class ProviderError extends Error {
  constructor(public provider: string, message: string, public retryable = true) {
    super(`[${provider}] ${message}`);
  }
}

export async function fetchJson(provider: string, url: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 30_000);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    const text = await res.text();
    let body: any = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text.slice(0, 500) }; }
    if (!res.ok) {
      const msg = body?.detail ?? body?.error ?? body?.message ?? text.slice(0, 300);
      // 4xx (hors 408/429) = erreur de requête non réessayable
      const retryable = res.status >= 500 || res.status === 429 || res.status === 408;
      throw new ProviderError(provider, `HTTP ${res.status}: ${typeof msg === "string" ? msg : JSON.stringify(msg)}`, retryable);
    }
    return body;
  } catch (e) {
    if (e instanceof ProviderError) throw e;
    throw new ProviderError(provider, e instanceof Error ? e.message : String(e), true);
  } finally {
    clearTimeout(t);
  }
}

export const num = (v: string | undefined, d: number) => (v && !isNaN(Number(v)) ? Number(v) : d);
