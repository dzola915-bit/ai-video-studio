import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession, verifySession } from "./session";
import { env } from "./env";
import type { User } from "@prisma/client";

/** Erreur HTTP ; le message est une clé i18n (portugais) traduite à la réponse. */
export class HttpError extends Error {
  constructor(public status: number, message: string, public vars?: Record<string, string | number>) {
    super(message);
  }
}

export const hashPassword = (p: string) => bcrypt.hash(p, 12);
export const verifyPassword = (p: string, h: string) => bcrypt.compare(p, h);

export async function createSession(user: Pick<User, "id" | "role" | "sessionVersion">) {
  const token = await signSession({ sub: user.id, role: user.role, v: user.sessionVersion });
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function destroySession() {
  cookies().delete(SESSION_COOKIE);
}

/** Utilisateur courant (ou null). Vérifie suspension + révocation de session. */
export async function getCurrentUser(): Promise<User | null> {
  const s = await verifySession(cookies().get(SESSION_COOKIE)?.value);
  if (!s) return null;
  const user = await prisma.user.findUnique({ where: { id: s.sub } });
  if (!user || user.sessionVersion !== s.v) return null;
  return user;
}

export async function requireUser(opts: { allowSuspended?: boolean } = {}): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Session expirée, reconnectez-vous");
  if (user.status === "SUSPENDED" && !opts.allowSuspended) throw new HttpError(403, "Compte suspendu. Contactez le support.");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "ADMIN") throw new HttpError(403, "Accès réservé à l'administrateur");
  return user;
}
