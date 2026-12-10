import { NextRequest, NextResponse } from "next/server";
import { addCatalogPresentation } from "@/lib/db";

interface Ctx {
  params: Promise<{ productId: string }>;
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { productId } = await params;
  const id = Number(productId);
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const label = typeof body?.label === "string" ? body.label.trim() : "";
  const price = Number(body?.price);
  const groupLabel = typeof body?.groupLabel === "string" ? body.groupLabel.trim() : "";
  const note = typeof body?.note === "string" && body.note.trim() ? body.note.trim() : null;

  if (!label) {
    return NextResponse.json({ error: "label requerido" }, { status: 400 });
  }
  if (!Number.isFinite(price) || price < 0) {
    return NextResponse.json({ error: "price debe ser un número positivo" }, { status: 400 });
  }

  try {
    const presentation = await addCatalogPresentation(id, { label, price, groupLabel, note });
    return NextResponse.json({ presentation });
  } catch {
    return NextResponse.json(
      { error: "ya existe esa presentación para este producto/grupo" },
      { status: 409 }
    );
  }
}
