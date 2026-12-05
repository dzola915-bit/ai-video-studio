import { NextResponse } from "next/server";
import { runDaily } from "@/lib/daily";

export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(await runDaily());
}
