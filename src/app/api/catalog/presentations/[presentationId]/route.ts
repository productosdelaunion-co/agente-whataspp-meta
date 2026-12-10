import { NextRequest, NextResponse } from "next/server";
import { deleteCatalogPresentation, updateCatalogPresentation } from "@/lib/db";

interface Ctx {
  params: Promise<{ presentationId: string }>;
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { presentationId } = await params;
  const id = Number(presentationId);
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const fields: { label?: string; price?: number; groupLabel?: string; note?: string | null } = {};

  if (body?.label !== undefined) {
    const label = typeof body.label === "string" ? body.label.trim() : "";
    if (!label) return NextResponse.json({ error: "label no puede estar vacío" }, { status: 400 });
    fields.label = label;
  }
  if (body?.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: "price debe ser un número positivo" }, { status: 400 });
    }
    fields.price = price;
  }
  if (body?.groupLabel !== undefined) {
    fields.groupLabel = typeof body.groupLabel === "string" ? body.groupLabel.trim() : "";
  }
  if (body?.note !== undefined) {
    fields.note = typeof body.note === "string" && body.note.trim() ? body.note.trim() : null;
  }

  await updateCatalogPresentation(id, fields);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { presentationId } = await params;
  const id = Number(presentationId);
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  await deleteCatalogPresentation(id);
  return NextResponse.json({ ok: true });
}
