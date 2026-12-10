import { getCatalogProductByKey, getCatalogProducts, type CatalogPresentation } from "./db";

function formatCOP(amount: number): string {
  return `$${amount.toLocaleString("es-CO")}`;
}

function renderTable(presentations: CatalogPresentation[]): string {
  const hasNote = presentations.some((p) => p.note);
  const header = hasNote ? "| Presentación | Envase | Precio |" : "| Presentación | Precio |";
  const divider = hasNote ? "|---|---|---:|" : "|---|---:|";
  const rows = presentations.map((p) =>
    hasNote
      ? `| ${p.label} | ${p.note ?? ""} | ${formatCOP(p.price)} |`
      : `| ${p.label} | ${formatCOP(p.price)} |`
  );
  return [header, divider, ...rows].join("\n");
}

// Arma la tabla markdown de un producto para el group_label dado ("" = tabla
// principal). Productos con varios grupos (ej. vino abocado: presentaciones +
// "Cajas para eventos") usan un placeholder por grupo en system-prompt.ts.
export async function renderProductTable(key: string, groupLabel = ""): Promise<string> {
  const product = await getCatalogProductByKey(key);
  if (!product) return "";
  const presentations = product.presentations.filter((p) => p.group_label === groupLabel);
  return renderTable(presentations);
}

export async function renderGeneralPriceTable(): Promise<string> {
  const products = await getCatalogProducts();
  const rows: string[] = [];
  for (const product of products) {
    if (!product.active) continue;
    for (const presentation of product.presentations) {
      rows.push(`| ${product.name} | ${presentation.label} | ${formatCOP(presentation.price)} |`);
    }
  }
  return ["| Producto | Presentación | Precio |", "|---|---|---:|", ...rows].join("\n");
}

const PLACEHOLDER_RE = /\{\{TABLE:([a-z_]+)(?:\|([^}]+))?\}\}/g;

// Reemplaza los marcadores {{TABLE:key}} / {{TABLE:key|Grupo}} / {{TABLE:general}}
// del template del system prompt por las tablas markdown generadas desde la DB.
export async function renderCatalogPlaceholders(template: string): Promise<string> {
  const matches = [...template.matchAll(PLACEHOLDER_RE)];
  let result = template;
  for (const [placeholder, key, groupLabel] of matches) {
    const table =
      key === "general" ? await renderGeneralPriceTable() : await renderProductTable(key, groupLabel ?? "");
    result = result.replace(placeholder, table);
  }
  return result;
}
