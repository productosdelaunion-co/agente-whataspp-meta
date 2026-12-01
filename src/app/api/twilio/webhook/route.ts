import { NextRequest, NextResponse } from "next/server";
import { verifyTwilioSignature, parseTwilioInboundMessage, handleTwilioInboundMessage } from "@/lib/twilio";

export async function POST(req: NextRequest) {
  const bodyText = await req.text();
  const params = Object.fromEntries(new URLSearchParams(bodyText));

  const authToken = process.env.TWILIO_AUTH_TOKEN ?? "";
  const signature = req.headers.get("x-twilio-signature");

  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const url = `${proto}://${host}${new URL(req.url).pathname}`;

  if (!verifyTwilioSignature(url, params, signature, authToken)) {
    return NextResponse.json({ error: "firma inválida" }, { status: 403 });
  }

  try {
    const message = parseTwilioInboundMessage(params);
    if (message) {
      await handleTwilioInboundMessage(message);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Twilio webhook error", error);
    return NextResponse.json({ error: "payload inválido" }, { status: 400 });
  }
}
