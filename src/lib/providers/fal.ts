import { fetchJson, num, type VideoProvider } from "./types";

// fal.ai – API de file d'attente : https://docs.fal.ai/model-endpoints/queue
const KEY = () => process.env.FAL_KEY ?? "";
const auth = () => ({ Authorization: `Key ${KEY()}`, "Content-Type": "application/json" });

export const falProvider: VideoProvider = {
  id: "fal",
  label: "fal.ai (Kling)",
  isConfigured: () => !!KEY(),
  supports: () => true,
  estimateCostUsd: ({ duration }) => duration * num(process.env.FAL_COST_PER_SECOND_USD, 0.07),
  async submit(input) {
    const model = input.imageDataUri
      ? process.env.FAL_I2V_MODEL ?? "fal-ai/kling-video/v2.1/standard/image-to-video"
      : process.env.FAL_T2V_MODEL ?? "fal-ai/kling-video/v2.1/master/text-to-video";
    const body: Record<string, unknown> = {
      prompt: input.prompt,
      duration: String(input.duration >= 10 ? 10 : 5),
      aspect_ratio: input.aspect,
      negative_prompt: "blur, distort, low quality, deformed hands, watermark, text artifacts",
    };
    if (input.imageDataUri) body.image_url = input.imageDataUri;
    const r = await fetchJson("fal", `https://queue.fal.run/${model}`, { method: "POST", headers: auth(), body: JSON.stringify(body) });
    return { jobId: JSON.stringify({ status: r.status_url, response: r.response_url }) };
  },
  async status(jobId) {
    const { status, response } = JSON.parse(jobId);
    const s = await fetchJson("fal", status, { headers: auth() });
    if (s.status === "IN_QUEUE" || s.status === "IN_PROGRESS") return { state: "pending" };
    if (s.status !== "COMPLETED") return { state: "failed", error: `Statut fal inattendu : ${s.status}` };
    try {
      const out = await fetchJson("fal", response, { headers: auth() });
      const url = out?.video?.url;
      return url ? { state: "succeeded", videoUrl: url } : { state: "failed", error: "Réponse fal sans vidéo" };
    } catch (e) {
      return { state: "failed", error: e instanceof Error ? e.message : String(e), retryable: false };
    }
  },
};
