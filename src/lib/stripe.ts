import Stripe from "stripe";
import { HttpError } from "./auth";

let client: Stripe | null = null;
export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new HttpError(503, "Pagamento por cartão indisponível");
  client ??= new Stripe(key, { typescript: true, appInfo: { name: "AI Video Studio Pro" } });
  return client;
}
export const stripeConfigured = () => !!process.env.STRIPE_SECRET_KEY;
