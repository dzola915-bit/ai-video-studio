import https from "node:https";
import dns from "node:dns";
import net from "node:net";
import { HttpError } from "./auth";

// Téléchargement sécurisé d'une page/image publique fournie par un client (import « lien produit »).
// Protection SSRF : https uniquement, port 443, adresses privées/locales refusées au moment même
// de la connexion (résistant au « DNS rebinding »), taille et durée limitées, 3 redirections max.

function isPublicIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0 || a >= 224) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
    return true;
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return false;
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return mapped ? isPublicIp(mapped[1]) : true;
  }
  return false;
}

const safeLookup: net.LookupFunction = (hostname, options, cb) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return cb(err, "", 4);
    const list = (addrs as unknown as dns.LookupAddress[]).filter((a) => isPublicIp(a.address));
    if (!list.length) return cb(new Error("Adresse non autorisée"), "", 4);
    if ((options as dns.LookupOptions).all) return (cb as any)(null, list);
    cb(null, list[0].address, list[0].family);
  });
};

export function checkUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { throw new HttpError(400, "Lien invalide"); }
  if (u.protocol !== "https:") throw new HttpError(400, "Le lien doit commencer par https://");
  if (u.port && u.port !== "443") throw new HttpError(400, "Lien non autorisé");
  if (u.username || u.password) throw new HttpError(400, "Lien non autorisé");
  if (net.isIP(u.hostname.replace(/^\[|\]$/g, ""))) throw new HttpError(400, "Lien non autorisé");
  return u;
}

export async function safeGet(raw: string, opts: { maxBytes: number; accept: string; redirects?: number }): Promise<{ body: Buffer; type: string; url: URL }> {
  const url = checkUrl(raw);
  const res = await new Promise<{ status: number; headers: Record<string, any>; body: Buffer }>((resolve, reject) => {
    const req = https.get(url, {
      lookup: safeLookup, timeout: 8000,
      headers: { "user-agent": "Mozilla/5.0 (compatible; AIVideoStudio/1.0; product-import)", accept: opts.accept, "accept-language": "fr-FR,fr;q=0.9" },
    }, (r) => {
      const chunks: Buffer[] = []; let size = 0;
      r.on("data", (c: Buffer) => {
        size += c.length;
        if (size > opts.maxBytes) { req.destroy(); reject(new HttpError(400, "Fichier trop volumineux")); return; }
        chunks.push(c);
      });
      r.on("end", () => resolve({ status: r.statusCode ?? 0, headers: r.headers, body: Buffer.concat(chunks) }));
      r.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("Délai dépassé")));
    req.on("error", reject);
  }).catch((e) => { throw e instanceof HttpError ? e : new HttpError(400, "Impossible d'ouvrir ce lien"); });

  if (res.status >= 300 && res.status < 400 && res.headers.location) {
    const left = opts.redirects ?? 3;
    if (left <= 0) throw new HttpError(400, "Trop de redirections");
    return safeGet(new URL(res.headers.location, url).toString(), { ...opts, redirects: left - 1 });
  }
  if (res.status !== 200) throw new HttpError(400, `Le site a refusé l'accès (${res.status}). Envoyez plutôt une photo.`);
  return { body: res.body, type: String(res.headers["content-type"] ?? ""), url };
}

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

/** Lit les balises Open Graph d'une page produit (Etsy, Shopify, Vinted, WooCommerce…). */
export function parseProductMeta(html: string, base: URL) {
  const meta = (name: string) => {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, "i");
    const tag = html.match(re)?.[0];
    const c = tag?.match(/content=["']([^"']*)["']/i)?.[1];
    return c ? decode(c).trim() : undefined;
  };
  const title = meta("og:title") ?? meta("twitter:title") ?? html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim();
  const description = meta("og:description") ?? meta("description") ?? meta("twitter:description");
  const img = meta("og:image:secure_url") ?? meta("og:image") ?? meta("twitter:image");
  let image: string | undefined;
  if (img) { try { image = new URL(img, base).toString(); } catch { /* ignore */ } }
  return { title: title ? decode(title).slice(0, 160) : undefined, description: description?.slice(0, 400), image };
}
