"use client";

import { useEffect, useRef, useState } from "react";
import MessageBubble from "./MessageBubble";
import ModeToggle from "./ModeToggle";
import StageSelector from "./StageSelector";
import TemplateSender from "./TemplateSender";
import type { ConversationStage } from "@/lib/stages";

interface MessageItem {
  id: number;
  role: "user" | "assistant" | "human";
  content: string;
  media_url: string | null;
  media_content_type: string | null;
  created_at: number;
}

const MAX_FILE_SIZE = 16 * 1024 * 1024;

interface ConversationData {
  id: number;
  phone: string;
  name: string | null;
  mode: "AI" | "HUMAN";
  stage: ConversationStage;
}

interface ConversationPanelProps {
  conversation: ConversationData;
  messages: MessageItem[];
  withinWindow: boolean;
  onModeChanged: (id: number, mode: "AI" | "HUMAN") => void;
  onStageChanged: (id: number, stage: ConversationStage) => void;
  onDeleted: (id: number) => void;
  onMessageSent: () => void;
}

export default function ConversationPanel({
  conversation,
  messages,
  withinWindow,
  onModeChanged,
  onStageChanged,
  onDeleted,
  onMessageSent,
}: ConversationPanelProps) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingFile, setPendingFile] = useState<{
    url: string;
    contentType: string;
    name: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastMessageIdRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const lastId = messages.length > 0 ? messages[messages.length - 1].id : null;
    if (lastId !== lastMessageIdRef.current) {
      lastMessageIdRef.current = lastId;
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  useEffect(() => {
    lastMessageIdRef.current = null;
  }, [conversation.id]);

  async function handleSend() {
    const content = text.trim();
    if ((!content && !pendingFile) || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/messages/${conversation.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          mediaUrl: pendingFile?.url,
          mediaContentType: pendingFile?.contentType,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        setText("");
        setPendingFile(null);
        onMessageSent();
      } else {
        setError(data?.error || "No se pudo enviar el mensaje.");
      }
    } catch {
      setError("No se pudo enviar el mensaje.");
    } finally {
      setSending(false);
    }
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > MAX_FILE_SIZE) {
      setError("El archivo supera el límite de 16 MB.");
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.url) {
        setPendingFile({ url: data.url, contentType: data.contentType, name: file.name });
      } else {
        setError(data?.error || "No se pudo subir el archivo.");
      }
    } catch {
      setError("No se pudo subir el archivo.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      `¿Borrar la conversación con ${conversation.name || conversation.phone}? Esta acción no se puede deshacer.`
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/conversations/${conversation.id}`, { method: "DELETE" });
      if (res.ok) {
        onDeleted(conversation.id);
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
        <div>
          <h2 className="font-semibold text-gray-900">{conversation.name || conversation.phone}</h2>
          <p className="text-sm text-gray-400">{conversation.phone}</p>
        </div>
        <div className="flex items-center gap-3">
          <StageSelector
            conversationId={conversation.id}
            stage={conversation.stage}
            onChanged={(stage) => onStageChanged(conversation.id, stage)}
          />
          <ModeToggle
            conversationId={conversation.id}
            mode={conversation.mode}
            onChanged={(mode) => onModeChanged(conversation.id, mode)}
          />
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="rounded-md border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            Borrar
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-gray-50 px-6 py-4">
        <div className="flex flex-col gap-3">
          {messages.map((m) => (
            <MessageBubble
              key={m.id}
              role={m.role}
              content={m.content}
              mediaUrl={m.media_url}
              mediaContentType={m.media_content_type}
              createdAt={m.created_at}
            />
          ))}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-gray-200 bg-white px-6 py-4">
        {conversation.mode === "AI" ? (
          <p className="text-center text-sm text-gray-400">
            El bot responde automáticamente. Cambiá a modo Humano para escribir.
          </p>
        ) : !withinWindow ? (
          <TemplateSender
            conversationId={conversation.id}
            defaultName={conversation.name ?? ""}
            onSent={onMessageSent}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {error && <p className="text-sm text-red-600">{error}</p>}
            {pendingFile && (
              <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm text-amber-800">
                <span className="truncate">📎 {pendingFile.name}</span>
                <button
                  onClick={() => setPendingFile(null)}
                  className="ml-auto text-amber-600 hover:text-amber-900"
                  aria-label="Quitar archivo"
                >
                  ×
                </button>
              </div>
            )}
            <div className="flex gap-2">
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileSelected}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                title="Adjuntar archivo"
                className="rounded-md border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
              >
                {uploading ? "..." : "📎"}
              </button>
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSend();
                }}
                placeholder="Escribí un mensaje..."
                className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
              <button
                onClick={handleSend}
                disabled={sending || uploading || (!text.trim() && !pendingFile)}
                className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
              >
                Enviar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
