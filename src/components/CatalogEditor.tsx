"use client";

import { useCallback, useEffect, useState } from "react";

interface Presentation {
  id: number;
  product_id: number;
  label: string;
  price: number;
  group_label: string;
  note: string | null;
  sort_order: number;
}

interface Product {
  id: number;
  key: string;
  name: string;
  sort_order: number;
  active: boolean;
  presentations: Presentation[];
}

function formatMoney(amount: number): string {
  return amount.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
}

export default function CatalogEditor() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [newKey, setNewKey] = useState("");
  const [newName, setNewName] = useState("");

  const reload = useCallback(async () => {
    const res = await fetch("/api/catalog/products");
    const data = await res.json();
    setProducts(data.products ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  async function handleAddProduct() {
    const key = newKey.trim();
    const name = newName.trim();
    if (!key || !name) return;
    const res = await fetch("/api/catalog/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, name }),
    });
    if (res.ok) {
      setNewKey("");
      setNewName("");
      await reload();
    } else {
      const data = await res.json().catch(() => null);
      alert(data?.error ?? "No se pudo crear el producto.");
    }
  }

  async function handleToggleActive(product: Product) {
    await fetch(`/api/catalog/products/${product.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !product.active }),
    });
    await reload();
  }

  async function handleRenameProduct(product: Product, name: string) {
    if (!name.trim() || name === product.name) return;
    await fetch(`/api/catalog/products/${product.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    await reload();
  }

  async function handleDeleteProduct(product: Product) {
    if (!window.confirm(`¿Eliminar "${product.name}" y todas sus presentaciones?`)) return;
    await fetch(`/api/catalog/products/${product.id}`, { method: "DELETE" });
    await reload();
  }

  async function handleUpdatePresentation(
    presentation: Presentation,
    fields: Partial<Pick<Presentation, "label" | "price" | "group_label" | "note">>
  ) {
    await fetch(`/api/catalog/presentations/${presentation.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: fields.label,
        price: fields.price,
        groupLabel: fields.group_label,
        note: fields.note,
      }),
    });
    await reload();
  }

  async function handleDeletePresentation(presentation: Presentation) {
    await fetch(`/api/catalog/presentations/${presentation.id}`, { method: "DELETE" });
    await reload();
  }

  async function handleAddPresentation(
    product: Product,
    data: { label: string; price: number; groupLabel: string; note: string }
  ) {
    if (!data.label.trim() || !Number.isFinite(data.price) || data.price < 0) return;
    const res = await fetch(`/api/catalog/products/${product.id}/presentations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: data.label.trim(),
        price: data.price,
        groupLabel: data.groupLabel.trim(),
        note: data.note.trim() || null,
      }),
    });
    if (res.ok) {
      await reload();
    } else {
      const err = await res.json().catch(() => null);
      alert(err?.error ?? "No se pudo agregar la presentación.");
    }
  }

  if (loading) {
    return <p className="p-6 text-sm text-gray-400">Cargando catálogo...</p>;
  }

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="mb-1 text-lg font-semibold text-gray-900">Catálogo de productos</h1>
      <p className="mb-6 text-sm text-gray-500">
        Los precios y presentaciones que edites aquí se reflejan de inmediato en lo que el bot le dice a
        los clientes. Las descripciones y reglas del manual siguen editándose por código.
      </p>

      <div className="mb-6 flex flex-wrap items-end gap-2 rounded-lg border border-gray-200 bg-gray-50 p-4">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-gray-500">Key (interno, sin espacios)</label>
          <input
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            placeholder="vino_seco"
            className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-amber-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-gray-500">Nombre</label>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Vino Seco"
            className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-amber-500 focus:outline-none"
          />
        </div>
        <button
          onClick={handleAddProduct}
          disabled={!newKey.trim() || !newName.trim()}
          className="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
        >
          Agregar producto
        </button>
      </div>

      <div className="flex flex-col gap-4">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onToggleActive={() => handleToggleActive(product)}
            onRename={(name) => handleRenameProduct(product, name)}
            onDelete={() => handleDeleteProduct(product)}
            onUpdatePresentation={handleUpdatePresentation}
            onDeletePresentation={handleDeletePresentation}
            onAddPresentation={(data) => handleAddPresentation(product, data)}
          />
        ))}
      </div>
    </div>
  );
}

interface ProductCardProps {
  product: Product;
  onToggleActive: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onUpdatePresentation: (
    presentation: Presentation,
    fields: Partial<Pick<Presentation, "label" | "price" | "group_label" | "note">>
  ) => void;
  onDeletePresentation: (presentation: Presentation) => void;
  onAddPresentation: (data: { label: string; price: number; groupLabel: string; note: string }) => void;
}

function ProductCard({
  product,
  onToggleActive,
  onRename,
  onDelete,
  onUpdatePresentation,
  onDeletePresentation,
  onAddPresentation,
}: ProductCardProps) {
  const [name, setName] = useState(product.name);
  const [newLabel, setNewLabel] = useState("");
  const [newGroup, setNewGroup] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newPrice, setNewPrice] = useState("");

  return (
    <div className={`rounded-lg border border-gray-200 p-4 ${product.active ? "" : "opacity-50"}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => onRename(name)}
          className="w-full max-w-xs rounded-md border border-transparent px-2 py-1 text-sm font-semibold text-gray-900 hover:border-gray-300 focus:border-amber-500 focus:outline-none"
        />
        <span className="shrink-0 text-xs text-gray-400">({product.key})</span>
        <div className="flex shrink-0 items-center gap-2">
          <label className="flex items-center gap-1 text-xs text-gray-500">
            <input type="checkbox" checked={product.active} onChange={onToggleActive} />
            Activo
          </label>
          <button onClick={onDelete} className="text-gray-400 hover:text-red-500" aria-label="Eliminar producto">
            ×
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        {product.presentations.map((p) => (
          <PresentationRow
            key={p.id}
            presentation={p}
            onUpdate={(fields) => onUpdatePresentation(p, fields)}
            onDelete={() => onDeletePresentation(p)}
          />
        ))}
        {product.presentations.length === 0 && (
          <p className="text-xs text-gray-400">Sin presentaciones todavía.</p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-gray-100 pt-3">
        <input
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder="Presentación (ej. 1 litro)"
          className="w-36 rounded-md border border-gray-300 px-2 py-1 text-xs focus:border-amber-500 focus:outline-none"
        />
        <input
          value={newGroup}
          onChange={(e) => setNewGroup(e.target.value)}
          placeholder="Grupo (opcional)"
          className="w-32 rounded-md border border-gray-300 px-2 py-1 text-xs focus:border-amber-500 focus:outline-none"
        />
        <input
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          placeholder="Nota (opcional)"
          className="w-32 rounded-md border border-gray-300 px-2 py-1 text-xs focus:border-amber-500 focus:outline-none"
        />
        <input
          value={newPrice}
          onChange={(e) => setNewPrice(e.target.value)}
          type="number"
          min="0"
          placeholder="Precio"
          className="w-24 rounded-md border border-gray-300 px-2 py-1 text-xs focus:border-amber-500 focus:outline-none"
        />
        <button
          onClick={() => {
            onAddPresentation({ label: newLabel, price: Number(newPrice), groupLabel: newGroup, note: newNote });
            setNewLabel("");
            setNewGroup("");
            setNewNote("");
            setNewPrice("");
          }}
          disabled={!newLabel.trim() || !newPrice}
          className="rounded-md bg-gray-900 px-3 py-1 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
        >
          Agregar presentación
        </button>
      </div>
    </div>
  );
}

interface PresentationRowProps {
  presentation: Presentation;
  onUpdate: (fields: Partial<Pick<Presentation, "label" | "price" | "group_label" | "note">>) => void;
  onDelete: () => void;
}

function PresentationRow({ presentation, onUpdate, onDelete }: PresentationRowProps) {
  const [label, setLabel] = useState(presentation.label);
  const [groupLabel, setGroupLabel] = useState(presentation.group_label);
  const [note, setNote] = useState(presentation.note ?? "");
  const [price, setPrice] = useState(String(presentation.price));

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md bg-gray-50 px-2 py-1.5 text-sm">
      <input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onBlur={() => label.trim() && label !== presentation.label && onUpdate({ label: label.trim() })}
        className="w-36 rounded border border-transparent bg-transparent px-1 py-0.5 hover:border-gray-300 focus:border-amber-500 focus:outline-none"
      />
      <input
        value={groupLabel}
        onChange={(e) => setGroupLabel(e.target.value)}
        onBlur={() => groupLabel !== presentation.group_label && onUpdate({ group_label: groupLabel })}
        placeholder="Grupo"
        className="w-28 rounded border border-transparent bg-transparent px-1 py-0.5 text-xs text-gray-500 hover:border-gray-300 focus:border-amber-500 focus:outline-none"
      />
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => note !== (presentation.note ?? "") && onUpdate({ note: note || null })}
        placeholder="Nota"
        className="w-28 rounded border border-transparent bg-transparent px-1 py-0.5 text-xs text-gray-500 hover:border-gray-300 focus:border-amber-500 focus:outline-none"
      />
      <input
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        onBlur={() => {
          const value = Number(price);
          if (Number.isFinite(value) && value >= 0 && value !== presentation.price) {
            onUpdate({ price: value });
          }
        }}
        type="number"
        min="0"
        className="w-24 rounded border border-transparent bg-transparent px-1 py-0.5 text-right font-medium hover:border-gray-300 focus:border-amber-500 focus:outline-none"
      />
      <span className="ml-auto text-xs text-gray-400">{formatMoney(presentation.price)}</span>
      <button onClick={onDelete} className="text-gray-400 hover:text-red-500" aria-label="Eliminar presentación">
        ×
      </button>
    </div>
  );
}
