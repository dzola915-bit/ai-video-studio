import type { ModeId } from "./plans";

export type PromptOptions = {
  prompt: string;
  presenter?: string; // description de l'avatar IA (Human AI Video)
  style?: string;
  aspect: string;
};

const PRESENTERS: Record<string, string> = {
  woman_casual: "a friendly young woman in casual clothes",
  man_business: "a confident man in a smart business outfit",
  woman_pro: "a professional woman presenter with a warm smile",
  man_casual: "a relaxed young man in streetwear",
};
export const PRESENTER_OPTIONS = Object.keys(PRESENTERS);

/** Transforme la demande utilisateur en prompt optimisé pour le mode choisi. */
export function buildPrompt(mode: ModeId, o: PromptOptions) {
  const p = o.prompt.trim();
  const style = o.style ? ` Style: ${o.style}.` : "";
  switch (mode) {
    case "TEXT_TO_VIDEO":
      return `${p}.${style} High quality, coherent motion, detailed.`;
    case "IMAGE_TO_VIDEO":
      return `Animate this image naturally: ${p}.${style} Keep the subject consistent with the reference image.`;
    case "PRODUCT_TO_VIDEO":
      return `Premium product showcase of the exact product in the reference image. ${p}. Smooth slow camera orbit, studio lighting, soft reflections, clean background, the product remains identical to the reference.${style}`;
    case "HUMAN_AI_VIDEO": {
      const who = PRESENTERS[o.presenter ?? ""] ?? PRESENTERS.woman_pro;
      return `${who} (a fictional AI-generated person) holds the exact product from the reference image and presents it to the camera, demonstrating how to use it. ${p}. Natural gestures, realistic hands, eye contact, bright commercial lighting, the product stays identical to the reference.${style}`;
    }
    case "ADVERTISING_VIDEO":
      return `Dynamic social media advertisement: ${p}. Fast-paced energetic cuts, bold commercial look, vibrant colors, eye-catching opening shot, optimized for ${o.aspect}.${style}`;
    case "CINEMATIC_VIDEO":
      return `Cinematic film shot: ${p}. Anamorphic lens, shallow depth of field, dramatic lighting, film grain, smooth dolly camera movement, 24fps feel.${style}`;
  }
}
