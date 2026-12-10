import { NextRequest, NextResponse } from "next/server";
import { getConversationById, insertMessage } from "@/lib/db";
import { sendTwilioTemplateMessage } from "@/lib/twilio-client";

interface Ctx {
  params: Promise<{ conversationId: string }>;
}

type TemplateKey = "quote_followup" | "shipping_update";

const CONTENT_SIDS: Record<TemplateKey, string | undefined> = {
  quote_followup: process.env.TWILIO_TEMPLATE_QUOTE_FOLLOWUP_SID,
  shipping_update: process.env.TWILIO_TEMPLATE_SHIPPING_UPDATE_SID,
};

function renderContent(template: TemplateKey, variables: Record<string, string>): string {
  if (template === "quote_followup") {
    return `Hola ${variables["1"]}, soy Baco de Vinos de La Unión Valle 🍷. Tu cotización de ${variables["2"]} sigue disponible. Si quieres continuar con tu pedido o tienes alguna duda, contáctanos por aquí.`;
  }
  return `Hola ${variables["1"]}, soy Baco de Vinos de La Unión Valle 🍷. Tu pedido ya fue despachado. Aquí tienes la foto de la guía de envío. Está en camino, llegará pronto.`;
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
  const template = body?.template as TemplateKey | undefined;
  const variables = body?.variables as Record<string, string> | undefined;

  if (template !== "quote_followup" && template !== "shipping_update") {
    return NextResponse.json({ error: "plantilla inválida" }, { status: 400 });
  }

  if (!variables?.["1"] || !variables?.["2"]) {
    return NextResponse.json({ error: "faltan variables de la plantilla" }, { status: 400 });
  }

  const contentSid = CONTENT_SIDS[template];
  if (!contentSid) {
    return NextResponse.json(
      { error: "la plantilla no está configurada (falta el Content SID en las variables de entorno)" },
      { status: 500 }
    );
  }

  const content = renderContent(template, variables);
  const mediaUrl = template === "shipping_update" ? variables["2"] : null;

  const message = await insertMessage(id, "human", content, mediaUrl, mediaUrl ? "image/jpeg" : null);

  try {
    await sendTwilioTemplateMessage(conversation.phone, contentSid, variables);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: `mensaje guardado pero no se pudo enviar por WhatsApp: ${detail}`, messageId: message.id },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, messageId: message.id });
}
