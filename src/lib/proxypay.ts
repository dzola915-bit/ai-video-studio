// ProxyPay (Angola) — pagamentos por referência Multicaixa (ATM, Multicaixa Express, homebanking).
// ⚠️ Implementado a partir da documentação pública v2 da ProxyPay: VALIDAR no sandbox antes de produção
// (ver docs/PAIEMENTS-ANGOLA.md). Requer um contrato com a ProxyPay e uma "Entidade" EMIS.
import crypto from "node:crypto";

const base = () => process.env.PROXYPAY_API_URL ?? "https://api.sandbox.proxypay.co.ao";
const key = () => process.env.PROXYPAY_API_KEY ?? "";
export const proxypayConfigured = () => !!key() && !!process.env.PROXYPAY_ENTITY_ID;

const headers = () => ({
  Authorization: `Token ${key()}`,
  Accept: "application/vnd.proxypay.v2+json",
  "Content-Type": "application/json",
});

async function call(method: string, path: string, body?: unknown) {
  const res = await fetch(base() + path, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  if (!res.ok) throw new Error(`ProxyPay ${method} ${path} → HTTP ${res.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

/** Gera um ID de referência e cria a referência com montante e validade. */
export async function createReference(amountKz: number, expiresAt: Date, orderId: string) {
  const referenceId = String(await call("POST", "/reference_ids"));
  await call("PUT", `/references/${referenceId}`, {
    amount: amountKz.toFixed(2),
    end_datetime: expiresAt.toISOString().slice(0, 10),
    custom_fields: { order_id: orderId },
  });
  return { entity: process.env.PROXYPAY_ENTITY_ID!, reference: referenceId };
}

export async function deleteReference(referenceId: string) {
  await call("DELETE", `/references/${referenceId}`).catch(() => {});
}

export type ProxyPayPayment = { id: string | number; reference_id: string | number; amount: string | number; custom_fields?: Record<string, string> };

/** Verifica a assinatura HMAC-SHA256 (hex) do callback, calculada com a chave API sobre o corpo bruto. */
export function verifySignature(rawBody: string, signature: string | null) {
  if (!signature || !key()) return false;
  const expected = crypto.createHmac("sha256", key()).update(rawBody).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Recuperação (fallback ao webhook): lista os pagamentos ainda não confirmados. */
export const listPayments = async (): Promise<ProxyPayPayment[]> => (await call("GET", "/payments")) ?? [];
export const ackPayment = (id: string | number) => call("DELETE", `/payments/${id}`);
