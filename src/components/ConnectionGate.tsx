"use client";

import { useCallback, useEffect, useState } from "react";
import QRScreen from "./QRScreen";
import DashboardHeader from "./DashboardHeader";
import ConversationList from "./ConversationList";
import ConversationPanel from "./ConversationPanel";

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
  last_message_at: number | null;
  last_message_preview: string | null;
}

interface MessageItem {
  id: number;
  conversation_id: number;
  role: "user" | "assistant" | "human";
  content: string;
  created_at: number;
}

export default function ConnectionGate() {
  const [connection, setConnection] = useState<ConnectionStatusResponse | null>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);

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

  function handleDeleted(id: number) {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (selectedId === id) {
      setSelectedId(null);
      setMessages([]);
    }
  }

  function handleDisconnected() {
    setConnection({ status: "disconnected", qrPng: null, phone: null });
    setConversations([]);
    setSelectedId(null);
    setMessages([]);
  }

  return (
    <div className="flex h-screen flex-col">
      <DashboardHeader phone={connection.phone} onDisconnected={handleDisconnected} />
      <div className="flex flex-1 overflow-hidden">
        <div className="w-80 shrink-0">
          <ConversationList
            conversations={conversations}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </div>
        <div className="flex-1">
          {selectedConversation ? (
            <ConversationPanel
              conversation={selectedConversation}
              messages={messages}
              onModeChanged={handleModeChanged}
              onDeleted={handleDeleted}
              onMessageSent={() => pollMessages(selectedConversation.id)}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-gray-400">
              Seleccioná una conversación para ver los mensajes.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
