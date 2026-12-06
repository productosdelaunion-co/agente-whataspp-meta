"use client";

import { useState } from "react";
import { tagColor } from "@/lib/tags";

interface TagEditorProps {
  conversationId: number;
  tags: string[];
  onChanged: (tags: string[]) => void;
}

export default function TagEditor({ conversationId, tags, onChanged }: TagEditorProps) {
  const [input, setInput] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(next: string[]) {
    setSaving(true);
    try {
      const res = await fetch(`/api/tags/${conversationId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tags: next }),
      });
      if (res.ok) {
        onChanged(next);
      }
    } finally {
      setSaving(false);
    }
  }

  function handleAdd() {
    const value = input.trim();
    if (!value || tags.includes(value)) {
      setInput("");
      return;
    }
    setInput("");
    save([...tags, value]);
  }

  function handleRemove(tag: string) {
    save(tags.filter((t) => t !== tag));
  }

  return (
    <div className="border-b border-gray-200 p-4">
      <h3 className="mb-2 text-sm font-semibold text-gray-900">Etiquetas</h3>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {tags.map((tag) => (
          <span
            key={tag}
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${tagColor(tag)}`}
          >
            {tag}
            <button onClick={() => handleRemove(tag)} aria-label={`Quitar ${tag}`} className="opacity-60 hover:opacity-100">
              ×
            </button>
          </span>
        ))}
        {tags.length === 0 && <span className="text-xs text-gray-400">Sin etiquetas.</span>}
      </div>
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") handleAdd();
        }}
        disabled={saving}
        placeholder="Agregar etiqueta y Enter..."
        className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-amber-500 focus:outline-none disabled:opacity-50"
      />
    </div>
  );
}
