
function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
}

export const env = {
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  get authSecret() {
    const s = required("AUTH_SECRET");
    if (s.length < 32) throw new Error("AUTH_SECRET doit faire au moins 32 caractères");
    return s;
  },
  cronSecret: process.env.CRON_SECRET ?? "",
  storageDir: process.env.STORAGE_DIR ?? "./storage",
  isProd: process.env.NODE_ENV === "production",
};
