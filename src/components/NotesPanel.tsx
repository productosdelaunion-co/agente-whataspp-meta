"use client";

import { useCallback, useEffect, useState } from "react";

interface Note {
  id: number;
  conversation_id: number;
  content: string;
  created_at: number;
}

interface NotesPanelProps {
  conversationId: number;
}

function formatDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function NotesPanel({ conversationId }: NotesPanelProps) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  const loadNotes = useCallback(async () => {
    try {
      const res = await fetch(`/api/notes/${conversationId}`);
      const data = await res.json();
      setNotes(data.notes ?? []);
    } catch {
      // noop
    }
  }, [conversationId]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  async function handleAdd() {
    const content = text.trim();
    if (!content || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/notes/${conversationId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (res.ok) {
        setText("");
        await loadNotes();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    await fetch(`/api/notes/item/${id}`, { method: "DELETE" });
  }

  return (
    <div className="border-b border-gray-200 p-4">
      <h3 className="mb-2 text-sm font-semibold text-gray-900">Notas internas</h3>
      <div className="mb-3 flex gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Agregar una nota..."
          rows={2}
          className="flex-1 resize-none rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-amber-500 focus:outline-none"
        />
        <button
          onClick={handleAdd}
          disabled={saving || !text.trim()}
          className="shrink-0 self-end rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
        >
          Agregar
        </button>
      </div>
      <div className="flex flex-col gap-2">
        {notes.length === 0 && <p className="text-xs text-gray-400">Sin notas todavía.</p>}
        {notes.map((n) => (
          <div key={n.id} className="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700">
            <div className="flex items-start justify-between gap-2">
              <p className="whitespace-pre-wrap">{n.content}</p>
              <button
                onClick={() => handleDelete(n.id)}
                className="shrink-0 text-gray-400 hover:text-red-500"
                aria-label="Borrar nota"
              >
                ×
              </button>
            </div>
            <p className="mt-1 text-[11px] text-gray-400">{formatDate(n.created_at)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
