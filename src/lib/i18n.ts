// Application en français. t() ne fait que remplacer les variables {x}.
export type Lang = "fr";
export type Vars = Record<string, string | number>;
export type T = (s: string, v?: Vars) => string;
export function translate(_lang: Lang, s: string, v?: Vars) {
  let out = s;
  if (v) for (const [k, val] of Object.entries(v)) out = out.split(`{${k}}`).join(String(val));
  return out;
}
export const tFor = (lang: Lang): T => (s, v) => translate(lang, s, v);
export const dateLocale = (_lang?: Lang) => "fr-FR";
export const asLang = (_x?: string | null): Lang => "fr";
export const langFromHeaders = (_c?: string | null, _a?: string | null): Lang => "fr";
