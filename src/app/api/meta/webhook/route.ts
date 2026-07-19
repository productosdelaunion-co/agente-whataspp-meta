import { NextRequest, NextResponse } from "next/server";
import { processMetaWebhookPayload, verifyMetaSignature } from "@/lib/meta";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken = process.env.META_VERIFY_TOKEN;
  if (mode === "subscribe" && token && expectedToken && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200, headers: { "content-type": "text/plain" } });
  }

  return NextResponse.json({ error: "verify token inválido" }, { status: 403 });
}

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("x-hub-signature-256");
  const secret = process.env.META_APP_SECRET ?? "";

  if (!verifyMetaSignature(body, signature, secret)) {
    return NextResponse.json({ error: "firma inválida" }, { status: 403 });
  }

  try {
    const payload = JSON.parse(body);
    await processMetaWebhookPayload(payload);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Meta webhook error", error);
    return NextResponse.json({ error: "payload inválido" }, { status: 400 });
  }
}
