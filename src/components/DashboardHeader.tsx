"use client";

import { useState } from "react";

interface DashboardHeaderProps {
  phone: string | null;
  onDisconnected: () => void;
}

export default function DashboardHeader({ phone, onDisconnected }: DashboardHeaderProps) {
  const [loading, setLoading] = useState(false);

  async function handleDisconnect() {
    const confirmed = window.confirm(
      "¿Desconectar el número de WhatsApp? Vas a tener que escanear el QR de nuevo."
    );
    if (!confirmed) return;

    setLoading(true);
    try {
      const res = await fetch("/api/connection/disconnect", { method: "POST" });
      if (res.ok) {
        onDisconnected();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <header className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-3">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        <h1 className="font-semibold text-gray-900">Agente WhatsApp</h1>
        {phone && <span className="text-sm text-gray-400">· {phone}</span>}
      </div>
      <button
        onClick={handleDisconnect}
        disabled={loading}
        className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
      >
        Desconectar
      </button>
    </header>
  );
}
