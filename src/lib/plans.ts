// Catalogue : plans, crédits et coût par mode. Partagé client/serveur. Prix en euros (TTC).

export type PlanId = "FREE" | "STARTER" | "PRO" | "BUSINESS";

export const CURRENCY = "EUR";
/** Prix moyen d'une vidéo de 5 s (10 crédits) dans un plan. */
export const pricePerVideo = (p: { priceEur: number; monthlyCredits: number }) => p.monthlyCredits ? (p.priceEur / p.monthlyCredits) * 10 : 0;

export const fmtEur = (eur: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: eur % 1 ? 2 : 0 }).format(eur);

export const PLANS: Record<PlanId, {
  name: string; priceEur: number; monthlyCredits: number; maxDuration: number; concurrent: number;
  features: string[]; highlight?: boolean;
}> = {
  FREE: { name: "Essai", priceEur: 0, monthlyCredits: 0, maxDuration: 5, concurrent: 1,
    features: ["20 crédits offerts", "Vidéos de 5 s", "Tous les modes à tester", "Vidéos avec filigrane"] },
  STARTER: { name: "Starter", priceEur: 19, monthlyCredits: 150, maxDuration: 5, concurrent: 2,
    features: ["150 crédits / mois", "Sans filigrane", "Vidéos jusqu'à 5 s", "Tous les modes IA", "Téléchargement HD", "Usage commercial"] },
  PRO: { name: "Pro", priceEur: 49, monthlyCredits: 600, maxDuration: 10, concurrent: 4, highlight: true,
    features: ["600 crédits / mois", "Sans filigrane", "Vidéos jusqu'à 10 s", "Human AI & Cinematic", "File prioritaire", "Usage commercial"] },
  BUSINESS: { name: "Business", priceEur: 149, monthlyCredits: 2000, maxDuration: 10, concurrent: 8,
    features: ["2 000 crédits / mois", "Sans filigrane", "Vidéos jusqu'à 10 s", "8 générations simultanées", "Support prioritaire", "Facturation entreprise"] },
};

export const PAID_PLANS = ["STARTER", "PRO", "BUSINESS"] as const;
export const TOPUP = { credits: 100, priceEur: 12 };
export const SIGNUP_BONUS = 20;
export const LOW_CREDITS_THRESHOLD = 20;
export const PERIOD_DAYS = 30;

export const MODES = {
  TEXT_TO_VIDEO: { label: "Text to Video", icon: "✍️", needsImage: false, baseCredits: 10,
    desc: "Décrivez une scène, l'IA la filme." },
  IMAGE_TO_VIDEO: { label: "Image to Video", icon: "🖼️", needsImage: true, baseCredits: 10,
    desc: "Donnez vie à n'importe quelle image." },
  PRODUCT_TO_VIDEO: { label: "Product to Video", icon: "📦", needsImage: true, baseCredits: 15,
    desc: "Votre photo produit en vidéo studio." },
  HUMAN_AI_VIDEO: { label: "Human AI Video", icon: "🧑‍💼", needsImage: true, baseCredits: 20,
    desc: "Un présentateur IA tient et présente votre produit." },
  ADVERTISING_VIDEO: { label: "Advertising Video", icon: "📣", needsImage: false, baseCredits: 15,
    desc: "Spot publicitaire dynamique pour les réseaux." },
  CINEMATIC_VIDEO: { label: "Cinematic Video", icon: "🎬", needsImage: false, baseCredits: 20,
    desc: "Rendu cinéma : lumière, profondeur, mouvements de caméra." },
} as const;

export type ModeId = keyof typeof MODES;
export const MODE_IDS = Object.keys(MODES) as ModeId[];
export const DURATIONS = [5, 10] as const;
export const ASPECTS = ["9:16", "16:9", "1:1"] as const;

export function creditCost(mode: ModeId, duration: number) {
  return MODES[mode].baseCredits * Math.max(1, Math.ceil(duration / 5));
}
