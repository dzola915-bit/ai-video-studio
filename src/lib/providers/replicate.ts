import { fetchJson, num, type VideoProvider } from "./types";

// Replicate – https://replicate.com/docs/reference/http
const TOKEN = () => process.env.REPLICATE_API_TOKEN ?? "";
const headers = () => ({ Authorization: `Bearer ${TOKEN()}`, "Content-Type": "application/json" });

export const replicateProvider: VideoProvider = {
  id: "replicate",
  label: "Replicate (MiniMax)",
  isConfigured: () => !!TOKEN(),
  supports: () => true,
  estimateCostUsd: ({ duration }) => duration * num(process.env.REPLICATE_COST_PER_SECOND_USD, 0.1),
  async submit(input) {
    const model = process.env.REPLICATE_MODEL ?? "minimax/video-01";
    const payload: Record<string, unknown> = { prompt: input.prompt, prompt_optimizer: true };
    if (input.imageDataUri) payload.first_frame_image = input.imageDataUri;
    const r = await fetchJson("replicate", `https://api.replicate.com/v1/models/${model}/predictions`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ input: payload }),
    });
    return { jobId: r.id };
  },
  async status(jobId) {
    const r = await fetchJson("replicate", `https://api.replicate.com/v1/predictions/${encodeURIComponent(jobId)}`, { headers: headers() });
    if (["starting", "processing"].includes(r.status)) return { state: "pending" };
    if (r.status === "succeeded") {
      const url = Array.isArray(r.output) ? r.output[0] : r.output;
      return url ? { state: "succeeded", videoUrl: url } : { state: "failed", error: "Sortie vide" };
    }
    return { state: "failed", error: r.error ? String(r.error) : `Statut ${r.status}`, retryable: false };
  },
};
