"use client";

import { useCallback, useEffect, useState } from "react";

interface Order {
  id: number;
  conversation_id: number;
  description: string;
  amount: number;
  created_at: number;
}

interface OrdersPanelProps {
  conversationId: number;
}

function formatMoney(amount: number): string {
  return amount.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
}

function formatDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit" });
}

export default function OrdersPanel({ conversationId }: OrdersPanelProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);

  const loadOrders = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${conversationId}`);
      const data = await res.json();
      setOrders(data.orders ?? []);
    } catch {
      // noop
    }
  }, [conversationId]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function handleAdd() {
    const desc = description.trim();
    const value = Number(amount);
    if (!desc || !Number.isFinite(value) || value <= 0 || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/orders/${conversationId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: desc, amount: value }),
      });
      if (res.ok) {
        setDescription("");
        setAmount("");
        await loadOrders();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    setOrders((prev) => prev.filter((o) => o.id !== id));
    await fetch(`/api/orders/item/${id}`, { method: "DELETE" });
  }

  const total = orders.reduce((sum, o) => sum + o.amount, 0);

  return (
    <div className="border-b border-gray-200 p-4">
      <h3 className="mb-2 text-sm font-semibold text-gray-900">Ventas / pedidos</h3>
      <div className="mb-3 flex flex-col gap-2">
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descripción (ej. 2 botellas vino)"
          className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-amber-500 focus:outline-none"
        />
        <div className="flex gap-2">
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            type="number"
            min="0"
            placeholder="Monto"
            className="flex-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-amber-500 focus:outline-none"
          />
          <button
            onClick={handleAdd}
            disabled={saving || !description.trim() || !amount}
            className="shrink-0 rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
          >
            Registrar
          </button>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {orders.length === 0 && <p className="text-xs text-gray-400">Sin ventas registradas.</p>}
        {orders.map((o) => (
          <div key={o.id} className="flex items-start justify-between gap-2 rounded-md bg-gray-50 px-3 py-2 text-sm">
            <div>
              <p className="text-gray-700">{o.description}</p>
              <p className="text-[11px] text-gray-400">{formatDate(o.created_at)}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-medium text-gray-900">{formatMoney(o.amount)}</span>
              <button
                onClick={() => handleDelete(o.id)}
                className="text-gray-400 hover:text-red-500"
                aria-label="Borrar venta"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
      {orders.length > 0 && (
        <div className="mt-2 flex justify-between border-t border-gray-200 pt-2 text-sm font-semibold text-gray-900">
          <span>Total</span>
          <span>{formatMoney(total)}</span>
        </div>
      )}
    </div>
  );
}
