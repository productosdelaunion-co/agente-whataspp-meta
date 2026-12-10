import { NextRequest, NextResponse } from "next/server";
import { getConversationById, getLastInboundMessageAt, getMessages, insertMessage } from "@/lib/db";
import { sendTwilioTextMessage } from "@/lib/twilio-client";

interface Ctx {
  params: Promise<{ conversationId: string }>;
}

const WINDOW_SECONDS = 24 * 60 * 60;

export async function GET(req: NextRequest, { params }: Ctx) {
  const { conversationId } = await params;
  const id = Number(conversationId);

  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  const limitParam = req.nextUrl.searchParams.get("limit");
  const limit = limitParam ? Number(limitParam) : 50;

  const messages = await getMessages(id, limit);
  const lastInboundAt = await getLastInboundMessageAt(id);
  const withinWindow = lastInboundAt !== null && Math.floor(Date.now() / 1000) - lastInboundAt < WINDOW_SECONDS;
  return NextResponse.json({ messages, withinWindow });
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { conversationId } = await params;
  const id = Number(conversationId);

  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  const conversation = await getConversationById(id);
  if (!conversation) {
    return NextResponse.json({ error: "conversación no encontrada" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  const mediaUrl = typeof body?.mediaUrl === "string" ? body.mediaUrl : null;
  const mediaContentType = typeof body?.mediaContentType === "string" ? body.mediaContentType : null;

  if (!content && !mediaUrl) {
    return NextResponse.json({ error: "content o archivo requerido" }, { status: 400 });
  }

  const message = await insertMessage(id, "human", content, mediaUrl, mediaContentType);

  try {
    await sendTwilioTextMessage(conversation.phone, content, mediaUrl ?? undefined);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: `mensaje guardado pero no se pudo enviar por WhatsApp: ${detail}`, messageId: message.id },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, messageId: message.id });
}
