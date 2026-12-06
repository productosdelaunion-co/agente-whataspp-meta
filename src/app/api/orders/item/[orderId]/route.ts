import { NextRequest, NextResponse } from "next/server";
import { deleteOrder } from "@/lib/db";

interface Ctx {
  params: Promise<{ orderId: string }>;
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { orderId } = await params;
  const id = Number(orderId);

  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  await deleteOrder(id);
  return NextResponse.json({ ok: true });
}
