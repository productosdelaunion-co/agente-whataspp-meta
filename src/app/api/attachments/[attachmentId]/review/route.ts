import { NextRequest, NextResponse } from "next/server";
import { confirmAttachment, rejectAttachment } from "@/lib/db";

interface Ctx {
  params: Promise<{ attachmentId: string }>;
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { attachmentId } = await params;
  const id = Number(attachmentId);

  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const action = body?.action;

  if (action === "confirm") {
    const amount = typeof body?.amount === "number" ? body.amount : undefined;
    const description = typeof body?.description === "string" ? body.description : undefined;
    const reference = typeof body?.reference === "string" ? body.reference : undefined;
    await confirmAttachment(id, { amount, description, reference });
    return NextResponse.json({ ok: true });
  }

  if (action === "reject") {
    await rejectAttachment(id);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "action debe ser 'confirm' o 'reject'" }, { status: 400 });
}
