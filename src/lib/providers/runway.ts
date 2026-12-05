import { fetchJson, num, type VideoProvider } from "./types";

// Runway – https://docs.dev.runwayml.com/  (image → vidéo)
const KEY = () => process.env.RUNWAY_API_KEY ?? "";
const headers = () => ({ Authorization: `Bearer ${KEY()}`, "X-Runway-Version": "2024-11-06", "Content-Type": "application/json" });
const RATIOS: Record<string, string> = { "16:9": "1280:720", "9:16": "720:1280", "1:1": "960:960" };

export const runwayProvider: VideoProvider = {
  id: "runway",
  label: "Runway (Gen-4)",
  isConfigured: () => !!KEY(),
  supports: (i) => !!i.imageDataUri, // ce fournisseur exige une image de départ
  estimateCostUsd: ({ duration }) => duration * num(process.env.RUNWAY_COST_PER_SECOND_USD, 0.05),
  async submit(input) {
    const r = await fetchJson("runway", "https://api.dev.runwayml.com/v1/image_to_video", {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        model: process.env.RUNWAY_MODEL ?? "gen4_turbo",
        promptImage: input.imageDataUri,
        promptText: input.prompt.slice(0, 1000),
        ratio: RATIOS[input.aspect] ?? "1280:720",
        duration: input.duration >= 10 ? 10 : 5,
      }),
    });
    return { jobId: r.id };
  },
  async status(jobId) {
    const r = await fetchJson("runway", `https://api.dev.runwayml.com/v1/tasks/${encodeURIComponent(jobId)}`, { headers: headers() });
    if (["PENDING", "THROTTLED", "RUNNING"].includes(r.status)) return { state: "pending" };
    if (r.status === "SUCCEEDED" && r.output?.[0]) return { state: "succeeded", videoUrl: r.output[0] };
    return { state: "failed", error: r.failure ?? `Statut ${r.status}`, retryable: false };
  },
};
