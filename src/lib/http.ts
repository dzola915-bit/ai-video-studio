import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { HttpError } from "./auth";
import { logError } from "./errors";
import { langFromHeaders, translate } from "./i18n";

/** Enveloppe une route API : gestion uniforme des erreurs + vérification d'origine (CSRF). */
export function route<A extends unknown[]>(handler: (req: Request, ...a: A) => Promise<Response>) {
  return async (req: Request, ...a: A) => {
    const lang = langFromHeaders(req.headers.get("cookie"), req.headers.get("accept-language"));
    const err = (s: string, status: number, vars?: Record<string, string | number>) =>
      NextResponse.json({ error: translate(lang, s, vars) }, { status });
    try {
      if (req.method !== "GET" && req.method !== "HEAD") assertSameOrigin(req);
      return await handler(req, ...a);
    } catch (e) {
      if (e instanceof HttpError) return err(e.message, e.status, e.vars);
      if (e instanceof ZodError) return err(e.issues[0]?.message ?? "Données invalides", 400);
      await logError("api", e, { url: req.url, method: req.method });
      return err("Erreur interne, réessayez", 500);
    }
  };
}

function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return; // appels serveur-à-serveur (webhooks/cron) : protégés par signature/secret
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    if (new URL(origin).host !== host) throw new HttpError(403, "Origine refusée");
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(403, "Origine refusée");
  }
}

export function clientIp(req: Request) {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}
