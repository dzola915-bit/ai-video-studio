"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MODES, MODE_IDS, DURATIONS, ASPECTS, creditCost, type ModeId } from "@/lib/plans";
import { api } from "./api";

const PRESENTERS = [
  ["woman_pro", "👩‍💼 Présentatrice professionnelle"], ["man_business", "👨‍💼 Homme d'affaires"],
  ["woman_casual", "👩 Jeune femme décontractée"], ["man_casual", "🧑 Jeune homme streetwear"],
];
const STYLES = ["", "Luxe et élégant", "Coloré et joyeux", "Minimaliste", "Parisien chic", "Néon nocturne"];
// Modèles prêts à l'emploi : un clic remplit le mode, la description et le style
const TEMPLATES: { icon: string; label: string; mode: ModeId; style: string; prompt: string }[] = [
  { icon: "💍", label: "Bijoux", mode: "PRODUCT_TO_VIDEO", style: "Luxe et élégant", prompt: "Bijou posé sur du velours noir, rotation lente, reflets scintillants, gros plan sur les détails" },
  { icon: "👗", label: "Mode", mode: "PRODUCT_TO_VIDEO", style: "Parisien chic", prompt: "Vêtement présenté sur un portant dans une boutique lumineuse, le tissu bouge légèrement, plan qui se rapproche" },
  { icon: "💄", label: "Cosmétique", mode: "PRODUCT_TO_VIDEO", style: "Minimaliste", prompt: "Produit de beauté sur un fond pastel avec des gouttes d'eau et des pétales, lumière douce du matin" },
  { icon: "🌙", label: "Déco & lampes", mode: "PRODUCT_TO_VIDEO", style: "", prompt: "Objet déco dans un salon cosy le soir, lumière chaude et douce, caméra qui tourne lentement autour" },
  { icon: "🍰", label: "Food", mode: "PRODUCT_TO_VIDEO", style: "Coloré et joyeux", prompt: "Plat appétissant sur une table en bois, vapeur légère, gros plan gourmand, lumière naturelle" },
  { icon: "📱", label: "Tech & gadgets", mode: "PRODUCT_TO_VIDEO", style: "Néon nocturne", prompt: "Gadget high-tech sur une surface noire brillante, reflets néon bleus et violets, rotation lente" },
  { icon: "📣", label: "Promo -30 %", mode: "ADVERTISING_VIDEO", style: "Coloré et joyeux", prompt: "Publicité dynamique pour une promotion de -30 % ce week-end, rythme rapide, ambiance festive" },
  { icon: "📦", label: "Unboxing", mode: "PRODUCT_TO_VIDEO", style: "", prompt: "Des mains ouvrent un joli colis et découvrent le produit, emballage soigné, lumière naturelle, plan rapproché" },
  { icon: "🎁", label: "Idée cadeau", mode: "PRODUCT_TO_VIDEO", style: "Luxe et élégant", prompt: "Le produit présenté comme le cadeau idéal, papier cadeau, rubans, lumières de fête douces en arrière-plan" },
  { icon: "✨", label: "Nouveauté", mode: "ADVERTISING_VIDEO", style: "Minimaliste", prompt: "Révélation d'un nouveau produit : apparition progressive, lumière qui balaie le produit, effet premium" },
  { icon: "🖐️", label: "Fait main", mode: "PRODUCT_TO_VIDEO", style: "", prompt: "Produit artisanal fait main posé dans un atelier chaleureux, outils en arrière-plan, gros plans sur les finitions" },
  { icon: "🧑‍💼", label: "Présentateur", mode: "HUMAN_AI_VIDEO", style: "", prompt: "Présente ce produit avec enthousiasme et explique pourquoi il est parfait au quotidien" },
];

const IDEAS: Record<ModeId, string> = {
  TEXT_TO_VIDEO: "Coucher de soleil sur la Seine à Paris, vue aérienne au drone, péniches qui naviguent",
  IMAGE_TO_VIDEO: "Les cheveux et la robe bougent doucement avec le vent, sourire naturel",
  PRODUCT_TO_VIDEO: "Flacon de parfum sur un marbre avec des gouttes d'eau et une lumière dorée",
  HUMAN_AI_VIDEO: "Explique avec enthousiasme pourquoi ce produit est parfait au quotidien",
  ADVERTISING_VIDEO: "Promo du week-end dans une boutique de mode moderne, -30 % sur tout",
  CINEMATIC_VIDEO: "Une voiture de collection traverse une route de Provence au lever du soleil",
};

export function Studio({ credits, maxDuration, maxVariants, verified, initialMode }: { credits: number; maxDuration: number; maxVariants: number; verified: boolean; initialMode: ModeId }) {
  const router = useRouter();
  const [mode, setMode] = useState<ModeId>(initialMode);
  const [prompt, setPrompt] = useState("");
  const [duration, setDuration] = useState(5);
  const [aspect, setAspect] = useState<(typeof ASPECTS)[number]>("9:16");
  const [presenter, setPresenter] = useState("woman_pro");
  const [style, setStyle] = useState("");
  const [asset, setAsset] = useState<{ id: string; url: string } | null>(null);
  const [rightsOk, setRightsOk] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [variants, setVariants] = useState(1);
  const [link, setLink] = useState("");

  const m = MODES[mode];
  const unit = useMemo(() => creditCost(mode, duration), [mode, duration]);
  const cost = unit * variants;
  const canSubmit = verified && prompt.trim().length >= 5 && credits >= cost && (!m.needsImage || asset) && (mode !== "HUMAN_AI_VIDEO" || aiConsent) && !busy;

  async function upload(file: File) {
    setErr("");
    if (!rightsOk) return setErr("Confirmez d'abord que vous avez les droits sur cette image.");
    if (file.size > 10 * 1024 * 1024) return setErr("Image trop lourde (10 Mo max).");
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", mode === "IMAGE_TO_VIDEO" ? "IMAGE" : "PRODUCT");
    fd.append("consent", "true");
    try { setAsset(await api("/api/uploads", { method: "POST", body: fd })); }
    catch (e) { setErr((e as Error).message); }
    finally { setUploading(false); }
  }

  async function importLink() {
    setErr("");
    if (!rightsOk) return setErr("Confirmez d'abord que vous avez les droits sur ce produit et ses photos.");
    setUploading(true);
    try {
      const r = await api("/api/uploads/from-url", { method: "POST", json: { url: link, consent: true } });
      setAsset({ id: r.id, url: r.url });
      if (!prompt.trim() && r.title) setPrompt(`${r.title}. Présentation attrayante du produit, lumière soignée, mouvement de caméra lent`.slice(0, 1500));
    } catch (e) { setErr((e as Error).message); }
    setUploading(false);
  }

  async function generate() {
    setErr(""); setBusy(true);
    try {
      await api("/api/generations", { method: "POST", json: {
        mode, prompt, duration, aspect, assetId: m.needsImage ? asset?.id : undefined,
        presenter: mode === "HUMAN_AI_VIDEO" ? presenter : undefined, style: style || undefined, aiPersonConsent: aiConsent, variants } });
      router.push("/app/history");
      router.refresh();
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {MODE_IDS.map((id) => (
            <button key={id} onClick={() => setMode(id)} className={`card p-3 text-left transition ${mode === id ? "border-brand-500 bg-brand-500/10" : "hover:border-ink-600"}`}>
              <div className="text-xl">{MODES[id].icon}</div>
              <div className="mt-1 text-sm font-medium text-white">{MODES[id].label}</div>
              <div className="text-xs text-slate-400">{MODES[id].desc}</div>
            </button>
          ))}
        </div>

        <div className="card p-5">
          <label className="label">⚡ Modèles prêts à l'emploi</label>
          <div className="flex flex-wrap gap-2">
            {TEMPLATES.map((tp) => (
              <button key={tp.label} onClick={() => { setMode(tp.mode); setPrompt(tp.prompt); setStyle(tp.style); setAspect("9:16"); }}
                className="rounded-full border border-ink-600 px-3 py-1.5 text-sm text-slate-200 transition hover:border-brand-500 hover:bg-brand-500/10">
                {tp.icon} {tp.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">Format vertical 9:16, idéal pour TikTok, Reels et Stories. Vous pouvez tout modifier ensuite.</p>
        </div>

        {m.needsImage && (
          <div className="card p-5">
            <label className="label">{mode === "IMAGE_TO_VIDEO" ? "Votre image" : "Photo du produit"}</label>
            <label className="mb-3 flex gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={rightsOk} onChange={(e) => setRightsOk(e.target.checked)} className="mt-1" />
              <span>Je confirme avoir les droits sur cette image et, si une personne y apparaît, son <b>consentement écrit</b>.</span>
            </label>
            {asset ? (
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset.url} alt="" className="h-28 w-28 rounded-xl object-cover" />
                <button onClick={() => setAsset(null)} className="btn-ghost text-xs">Changer d'image</button>
              </div>
            ) : (
              <label className={`flex h-36 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-ink-600 text-sm text-slate-400 hover:border-brand-500 ${!rightsOk ? "opacity-50" : ""}`}>
                {uploading ? "Envoi…" : <>📷 Cliquez ou prenez une photo<span className="text-xs text-slate-500">JPEG, PNG, WEBP · 10 Mo max · 256 px min</span></>}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={!rightsOk || uploading}
                  onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </label>
            )}
            {!asset && mode !== "IMAGE_TO_VIDEO" && (
              <div className="mt-3">
                <p className="mb-1.5 text-center text-xs text-slate-500">— ou collez le lien de votre annonce (Etsy, Shopify, boutique…) —</p>
                <div className="flex gap-2">
                  <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" className="input flex-1" />
                  <button onClick={importLink} disabled={!rightsOk || uploading || link.length < 10} className="btn-ghost">{uploading ? "…" : "Importer"}</button>
                </div>
              </div>
            )}
          </div>
        )}

        {mode === "HUMAN_AI_VIDEO" && (
          <div className="card p-5">
            <label className="label">Présentateur IA (personne fictive)</label>
            <div className="grid gap-2 sm:grid-cols-2">
              {PRESENTERS.map(([id, l]) => (
                <button key={id} onClick={() => setPresenter(id)} className={`rounded-xl border px-3 py-2.5 text-left text-sm ${presenter === id ? "border-brand-500 bg-brand-500/10 text-white" : "border-ink-600 text-slate-300"}`}>{l}</button>
              ))}
            </div>
            <label className="mt-4 flex gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} className="mt-1" />
              <span>Je comprends que le présentateur est une <b>personne fictive générée par IA</b> ; je ne le ferai pas passer pour une personne réelle et ne l'utiliserai pas pour tromper ou diffamer.</span>
            </label>
          </div>
        )}

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <label className="label">Description de la vidéo</label>
            <button onClick={() => setPrompt(IDEAS[mode])} className="text-xs text-brand-400 hover:underline">💡 Exemple</button>
          </div>
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={5} maxLength={1500} className="input resize-none"
            placeholder="Décrivez la scène, l'action, la lumière, l'ambiance…" />
          <p className="mt-1 text-right text-xs text-slate-500">{prompt.length}/1500</p>
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <div className="card space-y-5 p-5">
          <div>
            <label className="label">Format</label>
            <div className="grid grid-cols-3 gap-2">
              {ASPECTS.map((a) => (
                <button key={a} onClick={() => setAspect(a)} className={`rounded-xl border py-2 text-sm ${aspect === a ? "border-brand-500 bg-brand-500/10 text-white" : "border-ink-600 text-slate-400"}`}>
                  {a}<div className="text-[10px] text-slate-500">{a === "9:16" ? "TikTok/Reels" : a === "16:9" ? "YouTube" : "Carré"}</div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Durée</label>
            <div className="grid grid-cols-2 gap-2">
              {DURATIONS.map((d) => (
                <button key={d} disabled={d > maxDuration} onClick={() => setDuration(d)} className={`rounded-xl border py-2 text-sm disabled:opacity-40 ${duration === d ? "border-brand-500 bg-brand-500/10 text-white" : "border-ink-600 text-slate-400"}`}>
                  {d} s {d > maxDuration && "🔒"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Variantes à comparer</label>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((v) => (
                <button key={v} disabled={v > maxVariants} onClick={() => setVariants(v)} className={`rounded-xl border py-2 text-sm disabled:opacity-40 ${variants === v ? "border-brand-500 bg-brand-500/10 text-white" : "border-ink-600 text-slate-400"}`}>
                  {v} {v > maxVariants && "🔒"}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Plusieurs versions (angles différents) pour garder la meilleure.</p>
          </div>
          <div>
            <label className="label">Style</label>
            <select value={style} onChange={(e) => setStyle(e.target.value)} className="input">
              {STYLES.map((s) => <option key={s} value={s}>{s || "Automatique"}</option>)}
            </select>
          </div>
          <div className="rounded-xl bg-ink-900 p-4 text-sm">
            <div className="flex justify-between"><span className="text-slate-400">Coût</span><b className="text-white">{cost} crédits</b></div>
            <div className="mt-1 flex justify-between"><span className="text-slate-400">Solde</span><span className={credits < cost ? "text-red-300" : "text-slate-200"}>{credits} crédits</span></div>
          </div>
          {err && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
          {!verified && <p className="text-xs text-amber-300">Confirmez votre email pour générer.</p>}
          {credits < cost ? <a href="/app/billing" className="btn-primary w-full">Recharger des crédits</a> :
            <button onClick={generate} disabled={!canSubmit} className="btn-primary w-full py-3">{busy ? "Envoi…" : variants > 1 ? `✨ Générer ${variants} vidéos (${cost} cr.)` : `✨ Générer la vidéo (${cost} cr.)`}</button>}
          <p className="text-center text-xs text-slate-500">Si la génération échoue, vos crédits sont remboursés.</p>
        </div>
      </aside>
    </div>
  );
}
