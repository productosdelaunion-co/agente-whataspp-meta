import { NextRequest, NextResponse } from "next/server";
import { getConversationById, setStage } from "@/lib/db";
import { STAGES } from "@/lib/stages";

interface Ctx {
  params: Promise<{ conversationId: string }>;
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
  const stage = body?.stage;

  if (!STAGES.some((s) => s.value === stage)) {
    return NextResponse.json({ error: "stage inválido" }, { status: 400 });
  }

  await setStage(id, stage);
  return NextResponse.json({ ok: true });
}
