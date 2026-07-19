interface ConversationItem {
  id: number;
  phone: string;
  name: string | null;
  mode: "AI" | "HUMAN";
  last_message_at: number | null;
  last_message_preview: string | null;
}

interface ConversationListProps {
  conversations: ConversationItem[];
  selectedId: number | null;
  onSelect: (id: number) => void;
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
}: ConversationListProps) {
  return (
    <div className="flex h-full flex-col overflow-y-auto border-r border-gray-200 bg-white">
      {conversations.length === 0 && (
        <p className="p-4 text-sm text-gray-400">Todavía no hay conversaciones.</p>
      )}
      {conversations.map((c) => {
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
              <span className="truncate font-medium text-gray-900">{c.name || c.phone}</span>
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
