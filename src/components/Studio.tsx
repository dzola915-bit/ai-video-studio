"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MODES, MODE_IDS, DURATIONS, ASPECTS, creditCost, type ModeId } from "@/lib/plans";
import { api } from "./api";

const PRESENTERS = [
  ["woman_pro", "👩🏾‍💼 Apresentadora profissional"], ["man_business", "👨🏾‍💼 Homem de negócios"],
  ["woman_casual", "👩🏾 Jovem descontraída"], ["man_casual", "🧑🏾 Jovem streetwear"],
];
const STYLES = ["", "Luxo e elegante", "Colorido e alegre", "Minimalista", "Ambiente africano moderno", "Noturno néon"];
const IDEAS: Record<ModeId, string> = {
  TEXT_TO_VIDEO: "Pôr do sol sobre a baía de Luanda, vista aérea com drone, barcos a navegar",
  IMAGE_TO_VIDEO: "O cabelo e o vestido movem-se suavemente com o vento, sorriso natural",
  PRODUCT_TO_VIDEO: "Garrafa de perfume numa superfície de mármore com gotas de água e luz dourada",
  HUMAN_AI_VIDEO: "Explica com entusiasmo porque este produto é perfeito para o dia a dia",
  ADVERTISING_VIDEO: "Promoção de fim de semana numa loja de roupa moderna, -30% em tudo",
  CINEMATIC_VIDEO: "Um carro clássico atravessa uma estrada no deserto do Namibe ao amanhecer",
};

export function Studio({ credits, maxDuration, verified, initialMode }: { credits: number; maxDuration: number; verified: boolean; initialMode: ModeId }) {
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

  const m = MODES[mode];
  const cost = useMemo(() => creditCost(mode, duration), [mode, duration]);
  const canSubmit = verified && prompt.trim().length >= 5 && credits >= cost && (!m.needsImage || asset) && (mode !== "HUMAN_AI_VIDEO" || aiConsent) && !busy;

  async function upload(file: File) {
    setErr("");
    if (!rightsOk) return setErr("Confirme primeiro que tem os direitos sobre esta imagem.");
    if (file.size > 10 * 1024 * 1024) return setErr("Imagem demasiado pesada (máx. 10 MB).");
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", mode === "IMAGE_TO_VIDEO" ? "IMAGE" : "PRODUCT");
    fd.append("consent", "true");
    try { setAsset(await api("/api/uploads", { method: "POST", body: fd })); }
    catch (e) { setErr((e as Error).message); }
    finally { setUploading(false); }
  }

  async function generate() {
    setErr(""); setBusy(true);
    try {
      await api("/api/generations", { method: "POST", json: {
        mode, prompt, duration, aspect, assetId: m.needsImage ? asset?.id : undefined,
        presenter: mode === "HUMAN_AI_VIDEO" ? presenter : undefined, style: style || undefined, aiPersonConsent: aiConsent } });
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

        {m.needsImage && (
          <div className="card p-5">
            <label className="label">{mode === "IMAGE_TO_VIDEO" ? "A sua imagem" : "Foto do produto"}</label>
            <label className="mb-3 flex gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={rightsOk} onChange={(e) => setRightsOk(e.target.checked)} className="mt-1" />
              <span>Confirmo que tenho os direitos sobre esta imagem e, se aparecer alguém, o <b>consentimento escrito</b> dessa pessoa.</span>
            </label>
            {asset ? (
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset.url} alt="" className="h-28 w-28 rounded-xl object-cover" />
                <button onClick={() => setAsset(null)} className="btn-ghost text-xs">Mudar imagem</button>
              </div>
            ) : (
              <label className={`flex h-36 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-ink-600 text-sm text-slate-400 hover:border-brand-500 ${!rightsOk ? "opacity-50" : ""}`}>
                {uploading ? "A enviar…" : <>📷 Clique ou fotografe<span className="text-xs text-slate-500">JPEG, PNG, WEBP · máx. 10 MB · mín. 256 px</span></>}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={!rightsOk || uploading}
                  onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </label>
            )}
          </div>
        )}

        {mode === "HUMAN_AI_VIDEO" && (
          <div className="card p-5">
            <label className="label">Apresentador IA (pessoa fictícia)</label>
            <div className="grid gap-2 sm:grid-cols-2">
              {PRESENTERS.map(([id, l]) => (
                <button key={id} onClick={() => setPresenter(id)} className={`rounded-xl border px-3 py-2.5 text-left text-sm ${presenter === id ? "border-brand-500 bg-brand-500/10 text-white" : "border-ink-600 text-slate-300"}`}>{l}</button>
              ))}
            </div>
            <label className="mt-4 flex gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} className="mt-1" />
              <span>Compreendo que o apresentador é uma <b>pessoa fictícia gerada por IA</b>; não o farei passar por uma pessoa real nem o usarei para enganar ou difamar.</span>
            </label>
          </div>
        )}

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <label className="label">Descrição do vídeo</label>
            <button onClick={() => setPrompt(IDEAS[mode])} className="text-xs text-brand-400 hover:underline">💡 Exemplo</button>
          </div>
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={5} maxLength={1500} className="input resize-none"
            placeholder="Descreva a cena, a ação, a luz, o ambiente…" />
          <p className="mt-1 text-right text-xs text-slate-500">{prompt.length}/1500</p>
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <div className="card space-y-5 p-5">
          <div>
            <label className="label">Formato</label>
            <div className="grid grid-cols-3 gap-2">
              {ASPECTS.map((a) => (
                <button key={a} onClick={() => setAspect(a)} className={`rounded-xl border py-2 text-sm ${aspect === a ? "border-brand-500 bg-brand-500/10 text-white" : "border-ink-600 text-slate-400"}`}>
                  {a}<div className="text-[10px] text-slate-500">{a === "9:16" ? "TikTok/Reels" : a === "16:9" ? "YouTube" : "Feed"}</div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Duração</label>
            <div className="grid grid-cols-2 gap-2">
              {DURATIONS.map((d) => (
                <button key={d} disabled={d > maxDuration} onClick={() => setDuration(d)} className={`rounded-xl border py-2 text-sm disabled:opacity-40 ${duration === d ? "border-brand-500 bg-brand-500/10 text-white" : "border-ink-600 text-slate-400"}`}>
                  {d} s {d > maxDuration && "🔒"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Estilo</label>
            <select value={style} onChange={(e) => setStyle(e.target.value)} className="input">
              {STYLES.map((s) => <option key={s} value={s}>{s || "Automático"}</option>)}
            </select>
          </div>
          <div className="rounded-xl bg-ink-900 p-4 text-sm">
            <div className="flex justify-between"><span className="text-slate-400">Custo</span><b className="text-white">{cost} créditos</b></div>
            <div className="mt-1 flex justify-between"><span className="text-slate-400">Saldo</span><span className={credits < cost ? "text-red-300" : "text-slate-200"}>{credits} créditos</span></div>
          </div>
          {err && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
          {!verified && <p className="text-xs text-amber-300">Confirme o seu email para gerar.</p>}
          {credits < cost ? <a href="/app/billing" className="btn-primary w-full">Recarregar créditos</a> :
            <button onClick={generate} disabled={!canSubmit} className="btn-primary w-full py-3">{busy ? "A enviar…" : `✨ Gerar o vídeo (${cost} cr.)`}</button>}
          <p className="text-center text-xs text-slate-500">Se a geração falhar, os créditos são devolvidos.</p>
        </div>
      </aside>
    </div>
  );
}
