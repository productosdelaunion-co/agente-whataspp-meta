import "./env-loader";
import path from "node:path";
import fs from "node:fs";
import { start, shutdown, getSock } from "../src/lib/baileys/client";
import { getPendingOutbox, markOutboxSent } from "../src/lib/db";

const restartFlagPath = path.resolve(process.cwd(), "data", ".restart");
const authDir = path.resolve(process.cwd(), "auth");

async function processOutbox(): Promise<void> {
  const sock = getSock();
  if (!sock) return;

  const pending = await getPendingOutbox(20);
  for (const item of pending) {
    try {
      const jid = `${item.phone}@s.whatsapp.net`;
      await sock.sendMessage(jid, { text: item.content });
      await markOutboxSent(item.id);
      console.log(`[bot] → Outbox enviado a ${item.phone}`);
    } catch (err) {
      console.error(`[bot] Error enviando outbox id=${item.id}:`, err);
      // se deja sent=0, reintenta automáticamente en el siguiente tick
    }
  }
}

async function checkRestartFlag(): Promise<void> {
  if (!fs.existsSync(restartFlagPath)) return;

  console.log("[bot] Flag de reinicio detectado — desconectando sesión");
  try {
    fs.unlinkSync(restartFlagPath);
  } catch {
    // noop
  }

  await shutdown();

  try {
    fs.rmSync(authDir, { recursive: true, force: true });
  } catch {
    // noop, defensa adicional
  }

  await start();
}

async function main(): Promise<void> {
  console.log("[bot] Iniciando agente de WhatsApp...");

  // Baileys puede lanzar excepciones internas (p.ej. al reintentar un envío
  // justo después de que el socket ya se cerró) que de otro modo tumbarían
  // todo el proceso. La reconexión ya la maneja connection.update en client.ts.
  process.on("unhandledRejection", (err) => {
    console.error("[bot] unhandledRejection (ignorado):", err);
  });
  process.on("uncaughtException", (err) => {
    console.error("[bot] uncaughtException (ignorado):", err);
  });

  await start();

  setInterval(() => {
    processOutbox().catch((err) => console.error("[bot] Error en processOutbox:", err));
  }, 2000);

  setInterval(() => {
    checkRestartFlag().catch((err) => console.error("[bot] Error en checkRestartFlag:", err));
  }, 1000);
}

main().catch((err) => {
  console.error("[bot] Error fatal:", err);
  process.exit(1);
});
