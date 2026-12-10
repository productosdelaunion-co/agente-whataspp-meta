"use client";

import { useCallback, useEffect, useState } from "react";
import QRScreen from "./QRScreen";
import DashboardHeader from "./DashboardHeader";
import ConversationList from "./ConversationList";
import ConversationPanel from "./ConversationPanel";
import AttachmentsPanel from "./AttachmentsPanel";
import KanbanBoard from "./KanbanBoard";
import NotesPanel from "./NotesPanel";
import OrdersPanel from "./OrdersPanel";
import SalesSummary from "./SalesSummary";
import TagEditor from "./TagEditor";
import type { ConversationStage } from "@/lib/stages";

interface ConnectionStatusResponse {
  status: "disconnected" | "qr" | "connecting" | "connected";
  qrPng: string | null;
  phone: string | null;
}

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

interface MessageItem {
  id: number;
  conversation_id: number;
  role: "user" | "assistant" | "human";
  content: string;
  media_url: string | null;
  media_content_type: string | null;
  created_at: number;
}

export default function ConnectionGate() {
  const [connection, setConnection] = useState<ConnectionStatusResponse | null>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [withinWindow, setWithinWindow] = useState(true);
  const [view, setView] = useState<"list" | "board">("list");
  const [pendingConversationIds, setPendingConversationIds] = useState<Set<number>>(new Set());

  const pollConnection = useCallback(async () => {
    try {
      const res = await fetch("/api/connection/status");
      const data = await res.json();
      setConnection(data);
    } catch {
      // noop, reintenta en el siguiente tick
    }
  }, []);

  const pollConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/conversations");
      const data = await res.json();
      setConversations(data.conversations ?? []);
    } catch {
      // noop
    }
  }, []);

  const pollMessages = useCallback(async (id: number) => {
    try {
      const res = await fetch(`/api/messages/${id}`);
      const data = await res.json();
      setMessages(data.messages ?? []);
      setWithinWindow(data.withinWindow ?? true);
    } catch {
      // noop
    }
  }, []);

  const pollPendingAttachments = useCallback(async () => {
    try {
      const res = await fetch("/api/attachments/pending");
      const data = await res.json();
      const ids = new Set<number>((data.attachments ?? []).map((a: { conversation_id: number }) => a.conversation_id));
      setPendingConversationIds(ids);
    } catch {
      // noop
    }
  }, []);

  useEffect(() => {
    pollConnection();
    const timer = setInterval(pollConnection, 2000);
    return () => clearInterval(timer);
  }, [pollConnection]);

  useEffect(() => {
    if (connection?.status !== "connected") return;
    pollConversations();
    const timer = setInterval(pollConversations, 2000);
    return () => clearInterval(timer);
  }, [connection?.status, pollConversations]);

  useEffect(() => {
    if (connection?.status !== "connected") return;
    pollPendingAttachments();
    const timer = setInterval(pollPendingAttachments, 3000);
    return () => clearInterval(timer);
  }, [connection?.status, pollPendingAttachments]);

  useEffect(() => {
    if (!selectedId) return;
    pollMessages(selectedId);
    const timer = setInterval(() => pollMessages(selectedId), 2000);
    return () => clearInterval(timer);
  }, [selectedId, pollMessages]);

  if (!connection || connection.status !== "connected") {
    return (
      <QRScreen status={connection?.status ?? "disconnected"} qrPng={connection?.qrPng ?? null} />
    );
  }

  const selectedConversation = conversations.find((c) => c.id === selectedId) ?? null;

  function handleModeChanged(id: number, mode: "AI" | "HUMAN") {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, mode } : c)));
  }

  function handleStageChanged(id: number, stage: ConversationStage) {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, stage } : c)));
  }

  function handleTagsChanged(id: number, tags: string[]) {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, tags } : c)));
  }

  function handleDeleted(id: number) {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (selectedId === id) {
      setSelectedId(null);
      setMessages([]);
      setWithinWindow(true);
    }
  }

  function handleDisconnected() {
    setConnection({ status: "disconnected", qrPng: null, phone: null });
    setConversations([]);
    setSelectedId(null);
    setMessages([]);
    setWithinWindow(true);
  }

  return (
    <div className="flex h-screen flex-col">
      <DashboardHeader phone={connection.phone} onDisconnected={handleDisconnected} />
      <SalesSummary />
      <div className="flex items-center justify-between gap-1 border-b border-gray-200 bg-white px-4 pt-2">
        <div className="flex gap-1">
          {(["list", "board"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`rounded-t-md px-3 py-1.5 text-sm font-medium ${
                view === v ? "border-b-2 border-amber-600 text-amber-700" : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {v === "list" ? "Lista" : "Tablero"}
            </button>
          ))}
        </div>
        {pendingConversationIds.size > 0 && (
          <span className="mb-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            📎 {pendingConversationIds.size} pendiente{pendingConversationIds.size === 1 ? "" : "s"}
          </span>
        )}
      </div>
      {view === "board" ? (
        <div className="flex-1 overflow-hidden">
          <KanbanBoard
            conversations={conversations}
            onSelect={(id) => {
              setSelectedId(id);
              setView("list");
            }}
            onStageChanged={handleStageChanged}
          />
        </div>
      ) : (
        <div className="flex flex-1 overflow-hidden">
          <div className="w-80 shrink-0">
            <ConversationList
              conversations={conversations}
              selectedId={selectedId}
              onSelect={setSelectedId}
              pendingConversationIds={pendingConversationIds}
            />
          </div>
          <div className="flex-1">
            {selectedConversation ? (
              <ConversationPanel
                conversation={selectedConversation}
                messages={messages}
                withinWindow={withinWindow}
                onModeChanged={handleModeChanged}
                onStageChanged={handleStageChanged}
                onDeleted={handleDeleted}
                onMessageSent={() => pollMessages(selectedConversation.id)}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-gray-400">
                Seleccioná una conversación para ver los mensajes.
              </div>
            )}
          </div>
          {selectedConversation && (
            <div className="w-80 shrink-0 overflow-y-auto border-l border-gray-200 bg-white">
              <TagEditor
                conversationId={selectedConversation.id}
                tags={selectedConversation.tags}
                onChanged={(tags) => handleTagsChanged(selectedConversation.id, tags)}
              />
              <AttachmentsPanel
                conversationId={selectedConversation.id}
                onReviewed={() => {
                  pollConversations();
                  pollPendingAttachments();
                }}
              />
              <NotesPanel conversationId={selectedConversation.id} />
              <OrdersPanel conversationId={selectedConversation.id} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
