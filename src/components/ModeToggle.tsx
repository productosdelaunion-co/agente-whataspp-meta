"use client";

import { useState } from "react";

interface ModeToggleProps {
  conversationId: number;
  mode: "AI" | "HUMAN";
  onChanged: (mode: "AI" | "HUMAN") => void;
}

export default function ModeToggle({ conversationId, mode, onChanged }: ModeToggleProps) {
  const [loading, setLoading] = useState(false);
  const isAI = mode === "AI";

  async function toggle() {
    const next = isAI ? "HUMAN" : "AI";
    setLoading(true);
    try {
      const res = await fetch(`/api/mode/${conversationId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: next }),
      });
      if (res.ok) {
        onChanged(next);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={toggle}
      disabled={loading}
      className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition disabled:opacity-50 ${
        isAI
          ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
          : "bg-amber-100 text-amber-800 hover:bg-amber-200"
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${isAI ? "bg-emerald-500" : "bg-amber-500"}`} />
      {isAI ? "Modo IA" : "Modo Humano"}
    </button>
  );
}
