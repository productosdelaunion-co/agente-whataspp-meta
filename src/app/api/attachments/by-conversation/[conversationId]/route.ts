import { NextRequest, NextResponse } from "next/server";
import { getAttachmentsForConversation } from "@/lib/db";

interface Ctx {
  params: Promise<{ conversationId: string }>;
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { conversationId } = await params;
  const id = Number(conversationId);

  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  const attachments = await getAttachmentsForConversation(id);
  return NextResponse.json({ attachments });
}
