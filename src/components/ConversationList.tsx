"use client";

import { useState } from "react";
import { STAGES, stageInfo, type ConversationStage } from "@/lib/stages";
import { tagColor } from "@/lib/tags";

interface ConversationItem {
  id: number;
  phone: string;
  name: string | null;
  mode: "AI" | "HUMAN";
  stage: ConversationStage;
  tags: string[];
  last_message_at: number | null;
  last_message_preview: string | null;
}

interface ConversationListProps {
  conversations: ConversationItem[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  pendingConversationIds?: Set<number>;
}

function relativeTime(unixSeconds: number | null): string {
  if (!unixSeconds) return "";
  const diffMs = Date.now() - unixSeconds * 1000;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "ahora";
  if (diffMin < 60) return `hace ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `hace ${diffHr} h`;
  const diffDay = Math.floor(diffHr / 24);
  return `hace ${diffDay} d`;
}

export default function ConversationList({
  conversations,
  selectedId,
  onSelect,
  pendingConversationIds,
}: ConversationListProps) {
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<ConversationStage | "TODAS">("TODAS");

  const filtered = conversations.filter((c) => {
    if (stageFilter !== "TODAS" && c.stage !== stageFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      (c.name ?? "").toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  });

  return (
    <div className="flex h-full flex-col overflow-y-auto border-r border-gray-200 bg-white">
      <div className="flex flex-col gap-2 border-b border-gray-200 p-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre, teléfono o etiqueta..."
          className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-amber-500 focus:outline-none"
        />
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value as ConversationStage | "TODAS")}
          className="rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-700 focus:border-amber-500 focus:outline-none"
        >
          <option value="TODAS">Todas las etapas</option>
          {STAGES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      {filtered.length === 0 && (
        <p className="p-4 text-sm text-gray-400">
          {conversations.length === 0 ? "Todavía no hay conversaciones." : "Sin resultados para ese filtro."}
        </p>
      )}
      {filtered.map((c) => {
        const isSelected = c.id === selectedId;
        return (
          <button
            key={c.id}
            onClick={() => onSelect(c.id)}
            className={`flex flex-col gap-1 border-b border-gray-100 px-4 py-3 text-left transition ${
              isSelected ? "bg-gray-100" : "hover:bg-gray-50"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 truncate font-medium text-gray-900">
                {pendingConversationIds?.has(c.id) && (
                  <span title="Comprobante/guía pendiente de revisión">📎</span>
                )}
                {c.name || c.phone}
              </span>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  c.mode === "AI"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {c.mode}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${stageInfo(c.stage).badgeClass}`}
              >
                {stageInfo(c.stage).label}
              </span>
              {c.tags.map((tag) => (
                <span
                  key={tag}
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${tagColor(tag)}`}
                >
                  {tag}
                </span>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm text-gray-500">
                {c.last_message_preview || "Sin mensajes"}
              </span>
              <span className="shrink-0 text-[11px] text-gray-400">
                {relativeTime(c.last_message_at)}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
