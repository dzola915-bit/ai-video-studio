import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { route } from "@/lib/http";
import { portalUrl } from "@/lib/stripe-billing";

export const POST = route(async () => {
  const user = await requireUser({ allowSuspended: true });
  return NextResponse.json({ redirect: await portalUrl(user) });
});
