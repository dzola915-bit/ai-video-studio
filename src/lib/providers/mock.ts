import type { VideoProvider } from "./types";

// Fournisseur de démonstration : permet de tester tout le parcours (crédits, file, notifications)
// sans dépenser d'argent. Désactivé si ENABLE_MOCK_PROVIDER !== "true".
const jobs = new Map<string, number>();
const DELAY_MS = Number(process.env.MOCK_DELAY_MS ?? 8000);

export const mockProvider: VideoProvider = {
  id: "mock",
  label: "Demo (sem custo)",
  isConfigured: () => process.env.ENABLE_MOCK_PROVIDER === "true",
  supports: () => true,
  estimateCostUsd: () => 0,
  async submit(input) {
    if (input.prompt.includes("[simulate-failure]")) throw new Error("Échec simulé du fournisseur");
    const id = `mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    jobs.set(id, Date.now());
    return { jobId: id };
  },
  async status(jobId) {
    const ts = Number(jobId.split("_")[1]) || jobs.get(jobId) || 0;
    if (Date.now() - ts < DELAY_MS) return { state: "pending" };
    return { state: "succeeded", videoUrl: `${process.env.APP_URL ?? "http://localhost:3000"}/samples/demo.mp4` };
  },
};
