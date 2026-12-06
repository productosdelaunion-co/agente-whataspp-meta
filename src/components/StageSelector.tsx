"use client";

import { useState } from "react";
import { STAGES, type ConversationStage } from "@/lib/stages";

interface StageSelectorProps {
  conversationId: number;
  stage: ConversationStage;
  onChanged: (stage: ConversationStage) => void;
}

export default function StageSelector({ conversationId, stage, onChanged }: StageSelectorProps) {
  const [loading, setLoading] = useState(false);

  async function handleChange(next: ConversationStage) {
    setLoading(true);
    try {
      const res = await fetch(`/api/stage/${conversationId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: next }),
      });
      if (res.ok) {
        onChanged(next);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <select
      value={stage}
      disabled={loading}
      onChange={(e) => handleChange(e.target.value as ConversationStage)}
      className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm font-medium text-gray-700 disabled:opacity-50"
    >
      {STAGES.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
    </select>
  );
}
