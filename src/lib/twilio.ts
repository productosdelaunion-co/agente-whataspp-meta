import { createHmac, timingSafeEqual } from "node:crypto";
import { getOrCreateConversation, insertMessage, getRecentHistory, setConnectionState } from "./db";
import { generateReply } from "./llm";
import { sendTwilioTextMessage } from "./twilio-client";
import { handleIncomingAttachment } from "./attachments";
import { notifyNewMessage } from "./push";

export interface TwilioInboundMessage {
  from: string;
  to: string;
  messageId: string;
  text: string;
  profileName: string | null;
  mediaUrl: string | null;
  mediaContentType: string | null;
}

export function verifyTwilioSignature(
  url: string,
  params: Record<string, string>,
  signatureHeader: string | null,
  authToken: string
): boolean {
  if (!signatureHeader) return false;

  let data = url;
  for (const key of Object.keys(params).sort()) {
    data += key + params[key];
  }

  const expected = createHmac("sha1", authToken).update(data, "utf-8").digest("base64");

  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function parseTwilioInboundMessage(params: Record<string, string>): TwilioInboundMessage | null {
  const text = params.Body?.trim() ?? "";
  const from = params.From;
  const to = params.To;
  const numMedia = Number(params.NumMedia ?? "0");
  const mediaUrl = numMedia > 0 ? params.MediaUrl0 ?? null : null;
  const mediaContentType = numMedia > 0 ? params.MediaContentType0 ?? null : null;

  if (!from || !to) return null;
  if (!text && !mediaUrl) return null;

  return {
    from: from.replace(/^whatsapp:/, ""),
    to: to.replace(/^whatsapp:/, ""),
    messageId: params.MessageSid ?? "",
    text,
    profileName: params.ProfileName ?? null,
    mediaUrl,
    mediaContentType,
  };
}

export async function handleTwilioInboundMessage(message: TwilioInboundMessage): Promise<void> {
  await setConnectionState({ status: "connected", phone: message.to });

  const conversation = await getOrCreateConversation(message.from, message.profileName ?? message.from);
  const conversationId = conversation.id;

  const isImage = Boolean(message.mediaUrl && message.mediaContentType?.startsWith("image/"));
  const notifyTitle = conversation.name || message.from;

  if (isImage) {
    await insertMessage(conversationId, "user", message.text || "[imagen adjunta]");
    await notifyNewMessage(notifyTitle, message.text || "📎 Envió una imagen");
    await handleIncomingAttachment(conversationId, message.from, message.mediaUrl!, message.mediaContentType!);
    return;
  }

  await insertMessage(conversationId, "user", message.text);
  await notifyNewMessage(notifyTitle, message.text);

  const history = await getRecentHistory(conversationId, 20);

  if (conversation.mode === "HUMAN") {
    return;
  }

  const reply = await generateReply(history);
  await insertMessage(conversationId, "assistant", reply);
  await sendTwilioTextMessage(message.from, reply);
}
