import { createHmac, timingSafeEqual } from "node:crypto";
import { getOrCreateConversation, insertMessage, getRecentHistory, setConnectionState } from "./db";
import { generateReply } from "./llm";
import { sendTwilioTextMessage } from "./twilio-client";

export interface TwilioInboundMessage {
  from: string;
  to: string;
  messageId: string;
  text: string;
  profileName: string | null;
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
  const text = params.Body?.trim();
  const from = params.From;
  const to = params.To;
  if (!text || !from || !to) return null;

  return {
    from: from.replace(/^whatsapp:/, ""),
    to: to.replace(/^whatsapp:/, ""),
    messageId: params.MessageSid ?? "",
    text,
    profileName: params.ProfileName ?? null,
  };
}

export async function handleTwilioInboundMessage(message: TwilioInboundMessage): Promise<void> {
  await setConnectionState({ status: "connected", phone: message.to });

  const conversation = await getOrCreateConversation(message.from, message.profileName ?? message.from);
  const conversationId = conversation.id;
  await insertMessage(conversationId, "user", message.text);

  const history = await getRecentHistory(conversationId, 20);

  if (conversation.mode === "HUMAN") {
    return;
  }

  const reply = await generateReply(history);
  await insertMessage(conversationId, "assistant", reply);
  await sendTwilioTextMessage(message.from, reply);
}
