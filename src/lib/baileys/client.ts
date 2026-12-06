import path from "node:path";
import fs from "node:fs";
import makeWASocket, {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  Browsers,
  DisconnectReason,
  type WASocket,
} from "@whiskeysockets/baileys";
import pino from "pino";
import qrcodeTerminal from "qrcode-terminal";
import { setConnectionState, getConnectionState } from "../db";
import { registerMessageHandler } from "./handler";

const authDir = path.resolve(process.cwd(), "auth");
const logger = pino({ level: "warn" });

interface BotHandle {
  sock: WASocket;
}

let handle: BotHandle | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let starting = false;

export function getSock(): WASocket | null {
  return handle?.sock ?? null;
}

function scheduleReconnect(code: number | undefined): void {
  if (reconnectTimer) return;
  // Code 440 (connectionReplaced) ocurre justo después del pairing inicial:
  // WhatsApp abre un WS "definitivo" mientras el de pairing sigue activo.
  // Reintentar rápido entra en loop, por eso 15s acá vs 5s para el resto.
  const delay = code === 440 ? 15000 : 5000;
  console.log(`[bot] Reconectando en ${delay}ms (code=${code ?? "desconocido"})`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (handle) {
      try {
        handle.sock.end(undefined);
      } catch {
        // noop
      }
      handle = null;
    }
    start();
  }, delay);
}

export async function start(): Promise<void> {
  if (starting) return;
  starting = true;
  try {
    if (!fs.existsSync(authDir)) {
      fs.mkdirSync(authDir, { recursive: true });
    }

    const { state, saveCreds } = await useMultiFileAuthState(authDir);

    let version: [number, number, number] | undefined;
    try {
      const fetched = await fetchLatestBaileysVersion();
      version = fetched.version;
      console.log(`[bot] Usando versión de Baileys ${version.join(".")}`);
    } catch (err) {
      console.warn("[bot] No se pudo obtener la última versión de Baileys:", err);
    }

    const current = await getConnectionState();
    if (current.status === "disconnected") {
      await setConnectionState({ status: "connecting" });
    }

    const sock = makeWASocket({
      version,
      auth: state,
      logger,
      browser: Browsers.macOS("Desktop"),
      markOnlineOnConnect: false,
      syncFullHistory: false,
    });

    handle = { sock };

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", (update) => {
      const { connection, lastDisconnect, qr } = update;

      void (async () => {
        if (qr) {
          console.log("[bot] QR recibido — escanear desde el dashboard en localhost:3000");
          await setConnectionState({ status: "qr", qr_string: qr, phone: null });
          qrcodeTerminal.generate(qr, { small: true });
        }

        if (connection === "connecting") {
          const cur = await getConnectionState();
          if (cur.status === "disconnected") {
            await setConnectionState({ status: "connecting" });
          }
        }

        if (connection === "open") {
          const jid = sock.user?.id ?? "";
          const phone = jid.split(":")[0]?.split("@")[0] || null;
          console.log(`[bot] Conectado como ${phone ?? "desconocido"}`);
          await setConnectionState({ status: "connected", qr_string: null, phone });
        }

        if (connection === "close") {
          const statusCode = (
            lastDisconnect?.error as { output?: { statusCode?: number } } | undefined
          )?.output?.statusCode;
          console.log(`[bot] Conexión cerrada, code=${statusCode ?? "desconocido"}`);

          if (statusCode === DisconnectReason.loggedOut) {
            console.log("[bot] Sesión cerrada desde el teléfono — se requiere nuevo QR");
            await setConnectionState({ status: "disconnected", qr_string: null, phone: null });
            return;
          }

          // Cualquier otro code: no tocamos el estado en DB (puede seguir
          // mostrando "connected" mientras reconectamos transparentemente).
          scheduleReconnect(statusCode);
        }
      })();
    });

    registerMessageHandler(sock);
  } finally {
    starting = false;
  }
}

export async function shutdown(): Promise<void> {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (handle) {
    try {
      await handle.sock.logout();
    } catch {
      // ignore, puede que ya esté desconectado
    }
    try {
      handle.sock.end(undefined);
    } catch {
      // ignore
    }
    handle = null;
  }
}
