import { NextRequest, NextResponse } from "next/server";
import { deleteNote } from "@/lib/db";

interface Ctx {
  params: Promise<{ noteId: string }>;
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { noteId } = await params;
  const id = Number(noteId);

  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  await deleteNote(id);
  return NextResponse.json({ ok: true });
}
