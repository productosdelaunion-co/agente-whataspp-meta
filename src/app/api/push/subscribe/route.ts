import { NextRequest, NextResponse } from "next/server";
import { addPushSubscription } from "@/lib/db";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
  const p256dh = typeof body?.keys?.p256dh === "string" ? body.keys.p256dh : "";
  const auth = typeof body?.keys?.auth === "string" ? body.keys.auth : "";

  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json({ error: "suscripción inválida" }, { status: 400 });
  }

  await addPushSubscription(endpoint, p256dh, auth);
  return NextResponse.json({ ok: true });
}
