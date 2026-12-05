import { NextResponse } from "next/server";
import { verifySignature, ackPayment, type ProxyPayPayment } from "@/lib/proxypay";
import { handleProxyPayPayment } from "@/lib/payments";
import { logError } from "@/lib/errors";

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("x-signature"))) {
    await logError("webhook:proxypay", "Assinatura inválida", { ip: req.headers.get("x-forwarded-for") });
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }
  try {
    const p = JSON.parse(raw) as ProxyPayPayment;
    await handleProxyPayPayment(p);
    await ackPayment(p.id).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (e) {
    await logError("webhook:proxypay", e);
    return NextResponse.json({ error: "processing failed" }, { status: 500 }); // a ProxyPay volta a tentar
  }
}
