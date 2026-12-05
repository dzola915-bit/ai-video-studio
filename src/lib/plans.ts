// Catálogo comercial (Angola): planos, créditos e custos por modo. Partilhado cliente/servidor.
// Preços em Kwanza (AOA). Ajuste aqui e reinicie a aplicação.

export type PlanId = "FREE" | "STARTER" | "PRO" | "BUSINESS";

export const CURRENCY = "AOA";
export const fmtKz = (kz: number) => new Intl.NumberFormat("pt-AO").format(kz) + " Kz";

export const PLANS: Record<PlanId, {
  name: string; priceKz: number; monthlyCredits: number; maxDuration: number; concurrent: number;
  features: string[]; stripePriceEnv?: string; highlight?: boolean;
}> = {
  FREE: { name: "Teste", priceKz: 0, monthlyCredits: 0, maxDuration: 5, concurrent: 1,
    features: ["20 créditos grátis", "Vídeos de 5 s", "Todos os modos para testar"] },
  STARTER: { name: "Starter", priceKz: 15000, monthlyCredits: 200, maxDuration: 5, concurrent: 2, stripePriceEnv: "STRIPE_PRICE_STARTER",
    features: ["200 créditos / mês", "Vídeos até 5 s", "Todos os modos IA", "Download HD", "Uso comercial"] },
  PRO: { name: "Pro", priceKz: 45000, monthlyCredits: 600, maxDuration: 10, concurrent: 4, stripePriceEnv: "STRIPE_PRICE_PRO", highlight: true,
    features: ["600 créditos / mês", "Vídeos até 10 s", "Human AI & Cinematic", "Fila prioritária", "Uso comercial"] },
  BUSINESS: { name: "Business", priceKz: 135000, monthlyCredits: 2000, maxDuration: 10, concurrent: 8, stripePriceEnv: "STRIPE_PRICE_BUSINESS",
    features: ["2 000 créditos / mês", "Vídeos até 10 s", "8 gerações em simultâneo", "Suporte prioritário WhatsApp", "Faturação empresa"] },
};

export const PAID_PLANS = ["STARTER", "PRO", "BUSINESS"] as const;
export const TOPUP = { credits: 100, priceKz: 10000, stripePriceEnv: "STRIPE_PRICE_TOPUP_100" };
export const SIGNUP_BONUS = 20;
export const LOW_CREDITS_THRESHOLD = 20;
export const PERIOD_DAYS = 30;

export const MODES = {
  TEXT_TO_VIDEO: { label: "Text to Video", icon: "✍️", needsImage: false, baseCredits: 10,
    desc: "Descreva uma cena, a IA filma-a." },
  IMAGE_TO_VIDEO: { label: "Image to Video", icon: "🖼️", needsImage: true, baseCredits: 10,
    desc: "Dê vida a qualquer imagem." },
  PRODUCT_TO_VIDEO: { label: "Product to Video", icon: "📦", needsImage: true, baseCredits: 15,
    desc: "A foto do seu produto em vídeo de estúdio." },
  HUMAN_AI_VIDEO: { label: "Human AI Video", icon: "🧑🏾‍💼", needsImage: true, baseCredits: 20,
    desc: "Um apresentador IA segura e apresenta o seu produto." },
  ADVERTISING_VIDEO: { label: "Advertising Video", icon: "📣", needsImage: false, baseCredits: 15,
    desc: "Anúncio dinâmico para redes sociais." },
  CINEMATIC_VIDEO: { label: "Cinematic Video", icon: "🎬", needsImage: false, baseCredits: 20,
    desc: "Visual de cinema: luz, profundidade, movimentos de câmara." },
} as const;

export type ModeId = keyof typeof MODES;
export const MODE_IDS = Object.keys(MODES) as ModeId[];
export const DURATIONS = [5, 10] as const;
export const ASPECTS = ["9:16", "16:9", "1:1"] as const;

export function creditCost(mode: ModeId, duration: number) {
  return MODES[mode].baseCredits * Math.max(1, Math.ceil(duration / 5));
}
