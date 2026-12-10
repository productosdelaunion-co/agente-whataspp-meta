import { NextRequest, NextResponse } from "next/server";
import { createCatalogProduct, getCatalogProducts } from "@/lib/db";

export async function GET() {
  const products = await getCatalogProducts();
  return NextResponse.json({ products });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const key = typeof body?.key === "string" ? body.key.trim() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";

  if (!/^[a-z][a-z0-9_]*$/.test(key)) {
    return NextResponse.json(
      { error: "key debe ser minúsculas, números y guiones bajos (ej. vino_seco)" },
      { status: 400 }
    );
  }
  if (!name) {
    return NextResponse.json({ error: "name requerido" }, { status: 400 });
  }

  try {
    const product = await createCatalogProduct(key, name);
    return NextResponse.json({ product });
  } catch {
    return NextResponse.json({ error: "ya existe un producto con esa key" }, { status: 409 });
  }
}
