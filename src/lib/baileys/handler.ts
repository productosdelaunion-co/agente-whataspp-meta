import type { WASocket, WAMessage } from "@whiskeysockets/baileys";
import {
  getOrCreateConversation,
  getConversationById,
  insertMessage,
  getRecentHistory,
} from "../db";
import { generateReply } from "../llm";

function extractText(msg: WAMessage): string | null {
  const m = msg.message;
  if (!m) return null;
  return m.conversation || m.extendedTextMessage?.text || null;
}

// WhatsApp entrega primero una notificación con remoteJid @lid + senderPn
// (sin contenido) y luego, si hace falta reenvío, el mensaje real llega de
// nuevo por el mismo @lid pero sin senderPn. Cacheamos el mapeo lid→teléfono
// la primera vez que lo vemos para no perder el número en el reenvío.
const lidToPhoneJid = new Map<string, string>();

function resolvePhoneJid(remoteJid: string, isLid: boolean, senderPn: string | undefined): string | null {
  if (!isLid) return remoteJid;
  if (senderPn) {
    lidToPhoneJid.set(remoteJid, senderPn);
    return senderPn;
  }
  return lidToPhoneJid.get(remoteJid) ?? remoteJid;
}

export function registerMessageHandler(sock: WASocket): void {
  sock.ev.on("messages.upsert", ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      handleIncoming(sock, msg).catch((err) => {
        console.error("[bot] Error procesando mensaje entrante:", err);
      });
    }
  });
}

async function handleIncoming(sock: WASocket, msg: WAMessage): Promise<void> {
  if (msg.key.fromMe) return;

  const remoteJid = msg.key.remoteJid;
  if (!remoteJid) return;
  if (remoteJid.endsWith("@g.us")) return;

  const isLid = remoteJid.endsWith("@lid");
  if (!isLid && !remoteJid.endsWith("@s.whatsapp.net")) return;

  const phoneJid = resolvePhoneJid(remoteJid, isLid, msg.key.senderPn);
  if (!phoneJid) return;

  const text = extractText(msg);
  if (!text) return;

  const phone = phoneJid.split("@")[0];
  const pushName = msg.pushName ?? null;

  console.log(`[bot] ← Mensaje de ${phone}: "${text}"`);

  const convo = await getOrCreateConversation(phone, pushName);
  await insertMessage(convo.id, "user", text);

  // Re-leer por id: el toggle AI/HUMAN pudo haber pasado entre la
  // creación de la conversación y este check.
  const fresh = await getConversationById(convo.id);
  if (!fresh || fresh.mode !== "AI") return;

  const history = await getRecentHistory(convo.id, 20);

  console.log(`[bot] llamando LLM con ${history.length} mensajes...`);
  const startedAt = Date.now();
  let reply: string;
  try {
    reply = await generateReply(history);
  } catch (err) {
    console.error("[bot] Error llamando al LLM:", err);
    return;
  }
  console.log(`[bot] LLM respondió en ${Date.now() - startedAt}ms`);

  await insertMessage(convo.id, "assistant", reply);

  await sock.sendMessage(remoteJid, { text: reply });
  console.log(`[bot] → Enviado a ${phone}`);
}
