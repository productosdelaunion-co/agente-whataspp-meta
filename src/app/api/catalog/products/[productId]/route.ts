import { NextRequest, NextResponse } from "next/server";
import { deleteCatalogProduct, updateCatalogProduct } from "@/lib/db";

interface Ctx {
  params: Promise<{ productId: string }>;
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { productId } = await params;
  const id = Number(productId);
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const fields: { name?: string; sortOrder?: number; active?: boolean } = {};

  if (body?.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return NextResponse.json({ error: "name no puede estar vacío" }, { status: 400 });
    fields.name = name;
  }
  if (body?.sortOrder !== undefined) {
    const sortOrder = Number(body.sortOrder);
    if (!Number.isFinite(sortOrder)) {
      return NextResponse.json({ error: "sortOrder inválido" }, { status: 400 });
    }
    fields.sortOrder = sortOrder;
  }
  if (body?.active !== undefined) {
    fields.active = Boolean(body.active);
  }

  await updateCatalogProduct(id, fields);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { productId } = await params;
  const id = Number(productId);
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  await deleteCatalogProduct(id);
  return NextResponse.json({ ok: true });
}
