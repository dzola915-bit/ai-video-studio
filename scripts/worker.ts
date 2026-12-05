// Worker de geração: processa a fila em contínuo + tâche quotidienne às 06:00 (heure de Paris).
// Lançar: npm run worker  (em produção: serviço separado, ver docker-compose.yml)
import { processPendingJobs } from "../src/lib/jobs";
import { runDaily } from "../src/lib/daily";
import { prisma } from "../src/lib/db";

const INTERVAL = Number(process.env.WORKER_INTERVAL_MS ?? 5000);
let lastDaily = "";
let stop = false;
process.on("SIGTERM", () => (stop = true));
process.on("SIGINT", () => (stop = true));

async function main() {
  console.log(`🎬 Worker démarré (intervalle ${INTERVAL} ms)`);
  while (!stop) {
    try {
      const n = await processPendingJobs();
      if (n) console.log(`[worker] ${n} génération(s) traitée(s)`);
      const paris = new Date(Date.now() + 3600_000); // heure de Paris (hiver)
      const day = paris.toISOString().slice(0, 10);
      if (paris.getUTCHours() >= 6 && lastDaily !== day) {
        lastDaily = day;
        console.log("[worker] tâche quotidienne", await runDaily());
      }
    } catch (e) {
      console.error("[worker]", e);
    }
    await new Promise((r) => setTimeout(r, INTERVAL));
  }
  await prisma.$disconnect();
}
main();
