import { NextRequest, NextResponse } from "next/server";
import { getAttachmentById } from "@/lib/db";

interface Ctx {
  params: Promise<{ attachmentId: string }>;
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { attachmentId } = await params;
  const id = Number(attachmentId);

  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  const attachment = await getAttachmentById(id);
  if (!attachment) {
    return NextResponse.json({ error: "adjunto no encontrado" }, { status: 404 });
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!accountSid || !authToken) {
    return NextResponse.json({ error: "Twilio no configurado" }, { status: 500 });
  }

  const upstream = await fetch(attachment.media_url, {
    headers: { Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}` },
  });

  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: "no se pudo obtener la imagen" }, { status: 502 });
  }

  return new NextResponse(upstream.body, {
    headers: { "Content-Type": attachment.media_content_type },
  });
}
