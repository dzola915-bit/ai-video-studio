import { spawn } from "node:child_process";
import fs from "node:fs";
import { absPath } from "./storage";

// Filigrane des vidéos du plan d'essai : les abonnés téléchargent sans filigrane.
const FONT = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"].find((f) => fs.existsSync(f));

export async function addWatermark(rel: string): Promise<boolean> {
  if (!FONT) return false;
  const src = absPath(rel);
  const tmp = absPath(rel + ".wm");
  const brand = (process.env.BRAND_NAME ?? "AI Video Studio").replace(/[^\p{L}\p{N} .-]/gu, "");
  const label = `${brand} - Essai gratuit`;
  const vf = `drawtext=fontfile=${FONT}:text='${label}':fontcolor=white@0.75:fontsize=w/30:box=1:boxcolor=black@0.35:boxborderw=12:x=w-tw-24:y=24,` +
    `drawtext=fontfile=${FONT}:text='${brand}':fontcolor=white@0.22:fontsize=w/16:x=(w-tw)/2:y=(h-th)/2`;
  const ok = await new Promise<boolean>((resolve) => {
    const p = spawn("ffmpeg", ["-y", "-i", src, "-vf", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-c:a", "copy", "-movflags", "+faststart", "-f", "mp4", tmp], { stdio: "ignore" });
    p.on("error", () => resolve(false));
    p.on("exit", (code) => resolve(code === 0));
  });
  if (ok) fs.renameSync(tmp, src);
  else fs.rmSync(tmp, { force: true });
  return ok;
}
