"use client";

import { useCallback, useEffect, useState } from "react";
import { STAGES, type ConversationStage } from "@/lib/stages";

interface Summary {
  totalAll: number;
  totalThisMonth: number;
  countByStage: Record<ConversationStage, number>;
}

function formatMoney(amount: number): string {
  return amount.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
}

export default function SalesSummary() {
  const [summary, setSummary] = useState<Summary | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/summary");
      const data = await res.json();
      setSummary(data);
    } catch {
      // noop
    }
  }, []);

  useEffect(() => {
    loadSummary();
    const timer = setInterval(loadSummary, 5000);
    return () => clearInterval(timer);
  }, [loadSummary]);

  if (!summary) return null;

  return (
    <div className="flex flex-wrap gap-3 border-b border-gray-200 bg-white px-4 py-3">
      <div className="rounded-md bg-gray-50 px-4 py-2">
        <p className="text-[11px] text-gray-400">Total vendido</p>
        <p className="text-lg font-semibold text-gray-900">{formatMoney(summary.totalAll)}</p>
      </div>
      <div className="rounded-md bg-gray-50 px-4 py-2">
        <p className="text-[11px] text-gray-400">Ventas del mes</p>
        <p className="text-lg font-semibold text-gray-900">{formatMoney(summary.totalThisMonth)}</p>
      </div>
      {STAGES.map((s) => (
        <div key={s.value} className="rounded-md bg-gray-50 px-4 py-2">
          <p className="text-[11px] text-gray-400">{s.label}</p>
          <p className="text-lg font-semibold text-gray-900">{summary.countByStage[s.value]}</p>
        </div>
      ))}
    </div>
  );
}
