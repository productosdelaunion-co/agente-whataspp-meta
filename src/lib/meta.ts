import { createHmac, timingSafeEqual } from "node:crypto";
import { getOrCreateConversation, insertMessage, getRecentHistory, getConversationById } from "./db";
import { generateReply } from "./llm";
import { setConnectionState } from "./db";
import { sendMetaTextMessage } from "./meta-client";

export interface MetaInboundMessage {
  from: string;
  messageId: string;
  text: string;
  timestamp: string;
  phoneNumberId: string;
}

export interface MetaWebhookPayload {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      field?: string;
      value?: {
        messaging_product?: string;
        metadata?: { phone_number_id?: string };
        contacts?: Array<{ profile?: { name?: string } }>;
        messages?: Array<{
          from?: string;
          id?: string;
          timestamp?: string;
          type?: string;
          text?: { body?: string };
        }>;
      };
    }>;
  }>;
}

export function verifyMetaSignature(payload: string, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader) return false;
  const expected = `sha256=${createHmac("sha256", secret).update(payload).digest("hex")}`;
  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function extractTextMessagesFromPayload(payload: MetaWebhookPayload): MetaInboundMessage[] {
  const messages: MetaInboundMessage[] = [];

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== "messages") continue;
      const value = change.value;
      const phoneNumberId = value?.metadata?.phone_number_id ?? "";
      const contacts = value?.contacts ?? [];
      const profileName = contacts[0]?.profile?.name ?? null;

      for (const message of value?.messages ?? []) {
        if (message.type !== "text") continue;
        const text = message.text?.body?.trim();
        if (!text) continue;
        messages.push({
          from: message.from ?? "",
          messageId: message.id ?? "",
          text,
          timestamp: message.timestamp ?? "",
          phoneNumberId,
        });

        if (profileName) {
          const conversation = getOrCreateConversation(message.from ?? "", profileName);
          const current = getConversationById(conversation.id);
          if (current) {
            // keep name in sync for future lookups
          }
        }
      }
    }
  }

  return messages;
}

export async function handleMetaInboundMessage(message: MetaInboundMessage): Promise<void> {
  setConnectionState({ status: "connected", phone: message.phoneNumberId });

  const conversation = getOrCreateConversation(message.from, message.from);
  const conversationId = conversation.id;
  insertMessage(conversationId, "user", message.text);

  const history = getRecentHistory(conversationId, 20);
  const mode = conversation.mode;

  if (mode === "HUMAN") {
    return;
  }

  const reply = await generateReply(history);
  insertMessage(conversationId, "assistant", reply);
  await sendMetaTextMessage(message.from, reply);
}

export async function processMetaWebhookPayload(payload: unknown): Promise<MetaInboundMessage[]> {
  const parsed = payload as MetaWebhookPayload;
  const messages = extractTextMessagesFromPayload(parsed);
  for (const message of messages) {
    await handleMetaInboundMessage(message);
  }
  return messages;
}
