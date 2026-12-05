import { falProvider } from "./fal";
import { replicateProvider } from "./replicate";
import { runwayProvider } from "./runway";
import { mockProvider } from "./mock";
import type { ProviderInput, VideoProvider } from "./types";

export const ALL_PROVIDERS: VideoProvider[] = [falProvider, replicateProvider, runwayProvider, mockProvider];

export function getProvider(id: string) {
  return ALL_PROVIDERS.find((p) => p.id === id);
}

/**
 * Liste ordonnée des fournisseurs utilisables pour une requête.
 * Ordre = VIDEO_PROVIDER_PRIORITY (prix / qualité / perf décidés par l'admin), puis filtre
 * sur la configuration et les capacités. Le moteur essaie le suivant en cas d'échec (failover).
 */
export function candidateProviders(input: Pick<ProviderInput, "mode" | "imageDataUri">) {
  const order = (process.env.VIDEO_PROVIDER_PRIORITY ?? "fal,replicate,runway,mock").split(",").map((s) => s.trim());
  return order
    .map(getProvider)
    .filter((p): p is VideoProvider => !!p && p.isConfigured() && p.supports(input));
}

export function providerOverview() {
  return ALL_PROVIDERS.map((p) => ({ id: p.id, label: p.label, configured: p.isConfigured(), costPer5s: p.estimateCostUsd({ duration: 5 }) }));
}
