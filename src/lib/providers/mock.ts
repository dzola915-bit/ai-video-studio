import { spawn } from "node:child_process";
import fs from "node:fs";
import type { VideoProvider, ProviderInput } from "./types";
import { saveFile, absPath } from "../storage";

// Fournisseur de démonstration (SIMULATION, sans IA) : permet de tester tout le parcours
// (crédits, file d'attente, notifications, lecture, téléchargement) sans dépenser d'argent.
// Si ffmpeg est installé, il anime la photo envoyée (zoom lent + légende « Simulation »),
// sinon il renvoie une vidéo d'exemple. Désactivé si ENABLE_MOCK_PROVIDER !== "true".
const DELAY_MS = Number(process.env.MOCK_DELAY_MS ?? 8000);
const FONT = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"].find((f) => fs.existsSync(f));
const SIZES: Record<string, [number, number]> = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [960, 960] };

export const MOCK_PREFIX = "mock-storage:";

function render(id: string, input: ProviderInput) {
  const [w, h] = SIZES[input.aspect] ?? SIZES["16:9"];
  const frames = input.duration * 25;
  const final = absPath(`mock/${id}.mp4`);
  const out = absPath(`mock/${id}.part`);
  const caption = absPath(`mock/${id}.txt`);
  const raw = (input.userPrompt ?? input.prompt).replace(/\s+/g, " ").trim();
  // Police adaptée à la longueur du texte (tronqué au-delà de 2 lignes de lisibilité)
  const minFs = Math.round(h / 40);
  const max = Math.floor((w * 0.92) / (minFs * 0.62));
  const prompt = raw.length > max ? raw.slice(0, max - 1) + "…" : raw;
  fs.writeFileSync(caption, prompt);
  const fs1 = Math.max(minFs, Math.min(Math.round(h / 26), Math.floor((w * 0.92) / (Math.max(prompt.length, 1) * 0.62))));
  const text = FONT
    ? `,drawbox=y=ih-${fs1 * 4}:w=iw:h=${fs1 * 4}:color=black@0.55:t=fill` +
      `,drawtext=fontfile=${FONT}:textfile=${caption}:fontcolor=white:fontsize=${fs1}:x=(w-tw)/2:y=h-${fs1 * 3}` +
      `,drawtext=fontfile=${FONT}:text='SIMULATION - mode demo (sans IA)':fontcolor=0xA78BFA:fontsize=${Math.round(fs1 * 0.7)}:x=(w-tw)/2:y=h-${Math.round(fs1 * 1.5)}`
    : "";
  const fade = `,fade=t=in:st=0:d=0.6,fade=t=out:st=${input.duration - 0.6}:d=0.6,format=yuv420p`;
  let args: string[];
  if (input.imageDataUri) {
    const img = absPath(`mock/${id}.img`);
    fs.writeFileSync(img, Buffer.from(input.imageDataUri.split(",")[1] ?? "", "base64"));
    // Produit entier visible (jamais rogné) sur un fond flouté de la même photo
    const zoom = `split[a][b];[a]scale=${w * 2}:${h * 2}:force_original_aspect_ratio=increase,crop=${w * 2}:${h * 2},boxblur=30,eq=brightness=-0.15[bg];` +
      `[b]scale=${w * 2}:${h * 2}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,` +
      `zoompan=z='min(zoom+0.0015,1.3)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${w}x${h}:fps=25`;
    args = ["-y", "-loop", "1", "-i", img, "-vf", zoom + text + fade, "-frames:v", String(frames), "-c:v", "libx264", "-preset", "veryfast", "-movflags", "+faststart", "-f", "mp4", out];
  } else {
    const bg = `gradients=s=${w}x${h}:c0=0x1E1B4B:c1=0x7C3AED:c2=0xDB2777:speed=0.02:d=${input.duration}:r=25`;
    args = ["-y", "-f", "lavfi", "-i", bg, "-vf", "null" + text + fade, "-frames:v", String(frames), "-c:v", "libx264", "-preset", "veryfast", "-movflags", "+faststart", "-f", "mp4", out];
  }
  const p = spawn("ffmpeg", args, { stdio: "ignore" });
  const failed = () => fs.writeFileSync(absPath(`mock/${id}.err`), "");
  p.on("error", failed);
  p.on("exit", (code) => {
    for (const ext of ["img", "txt", "keep"]) fs.rmSync(absPath(`mock/${id}.${ext}`), { force: true });
    if (code === 0) fs.renameSync(out, final); else failed();
  });
}

export const mockProvider: VideoProvider = {
  id: "mock",
  label: "Démo (gratuit)",
  isConfigured: () => process.env.ENABLE_MOCK_PROVIDER === "true",
  supports: () => true,
  estimateCostUsd: () => 0,
  async submit(input) {
    if (input.prompt.includes("[simulate-failure]")) throw new Error("Échec simulé du fournisseur");
    const id = `mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      await saveFile(`mock/${id}.keep`, Buffer.from(""));
      render(id, input);
    } catch {
      fs.writeFileSync(absPath(`mock/${id}.err`), "");
    }
    return { jobId: id };
  },
  async status(jobId) {
    const ts = Number(jobId.split("_")[1]) || 0;
    if (Date.now() - ts < DELAY_MS) return { state: "pending" };
    if (!/^mock_\d+_[a-z0-9]+$/.test(jobId)) return fallback();
    if (fs.existsSync(absPath(`mock/${jobId}.mp4`))) return { state: "succeeded", videoUrl: `${MOCK_PREFIX}mock/${jobId}.mp4` };
    if (fs.existsSync(absPath(`mock/${jobId}.err`)) || Date.now() - ts > 120_000) return fallback();
    return { state: "pending" };
  },
};

const fallback = () => ({ state: "succeeded" as const, videoUrl: `${process.env.APP_URL ?? "http://localhost:3000"}/samples/demo.mp4` });
