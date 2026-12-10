import https from "node:https";
import tls from "node:tls";
import OpenAI from "openai";
import { buildSystemPrompt } from "./system-prompt";
import type { Message } from "./db";

// NODE_OPTIONS=--use-system-ca (necesario para que Baileys/WhatsApp validen
// su certificado en esta máquina) hace que Node delegue en el almacén de
// certificados de Windows, que a su vez intenta comprobar la revocación
// (CRL/OCSP) y corta la conexión a medias si no puede contactar ese servidor
// (CRYPT_E_NO_REVOCATION_CHECK). Para las llamadas a OpenAI forzamos el
// bundle de CAs propio de Node (sin pasar por el verificador del sistema)
// pasando `ca` explícito al agente HTTPS.
const openaiHttpsAgent = new https.Agent({ ca: [...tls.rootCertificates] });

export function getClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY no está definida en el entorno");
  }
  return new OpenAI({ apiKey, httpAgent: openaiHttpsAgent });
}

function mapRoleForLLM(role: Message["role"]): "user" | "assistant" {
  // Los mensajes 'human' salieron del dashboard del lado del bot,
  // el LLM debe verlos como sus propias respuestas previas.
  return role === "user" ? "user" : "assistant";
}

export async function generateReply(history: Message[]): Promise<string> {
  const client = getClient();
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: await buildSystemPrompt() },
    ...history.map((m) => ({
      role: mapRoleForLLM(m.role),
      content: m.content,
    })),
  ];

  const completion = await client.chat.completions.create({
    model,
    messages,
  });

  const reply = completion.choices[0]?.message?.content;
  if (!reply) {
    throw new Error("OpenAI no devolvió contenido en la respuesta");
  }
  return reply.trim();
}
