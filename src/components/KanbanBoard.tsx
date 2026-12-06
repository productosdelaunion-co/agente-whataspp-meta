import { STAGES, type ConversationStage } from "@/lib/stages";
import { tagColor } from "@/lib/tags";
import StageSelector from "./StageSelector";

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

interface KanbanBoardProps {
  conversations: ConversationItem[];
  onSelect: (id: number) => void;
  onStageChanged: (id: number, stage: ConversationStage) => void;
}

export default function KanbanBoard({ conversations, onSelect, onStageChanged }: KanbanBoardProps) {
  return (
    <div className="flex h-full gap-3 overflow-x-auto bg-gray-50 p-4">
      {STAGES.map((stage) => {
        const items = conversations.filter((c) => c.stage === stage.value);
        return (
          <div key={stage.value} className="flex w-64 shrink-0 flex-col rounded-md bg-gray-100">
            <div className="flex items-center justify-between px-3 py-2">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${stage.badgeClass}`}>
                {stage.label}
              </span>
              <span className="text-xs text-gray-400">{items.length}</span>
            </div>
            <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
              {items.map((c) => (
                <div key={c.id} className="rounded-md border border-gray-200 bg-white px-3 py-2 shadow-sm">
                  <button
                    onClick={() => onSelect(c.id)}
                    className="mb-1 block w-full truncate text-left text-sm font-medium text-gray-900 hover:underline"
                  >
                    {c.name || c.phone}
                  </button>
                  <p className="mb-2 truncate text-xs text-gray-500">{c.last_message_preview || "Sin mensajes"}</p>
                  {c.tags.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1">
                      {c.tags.map((tag) => (
                        <span key={tag} className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${tagColor(tag)}`}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  <StageSelector
                    conversationId={c.id}
                    stage={c.stage}
                    onChanged={(next) => onStageChanged(c.id, next)}
                  />
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
