# Agente de WhatsApp local

Agente de WhatsApp que se conecta a un número real vía
[Baileys](https://github.com/WhiskeySockets/Baileys) (WhatsApp Web,
sin Meta API ni Twilio) y responde mensajes con un LLM a través de la
[API de OpenAI](https://platform.openai.com). Incluye un dashboard
local (Next.js) para ver conversaciones, intervenir manualmente y
togglear cada chat entre modo **IA** (responde el bot) y modo
**Humano** (respondés vos desde el dashboard).

Todo corre en `localhost`. Los datos viven en SQLite (archivo local
en `./data/messages.db`). La sesión de WhatsApp Web la guarda Baileys
en `./auth/`.

## Requisitos

- Node.js **20.9+** (recomendado 22 — ver `.nvmrc`)
- Una cuenta de [OpenAI](https://platform.openai.com) con créditos
  cargados (tarjeta agregada — sin eso las requests fallan con 429)

## Instalación

```bash
npm install
cp .env.example .env.local
```

Editá `.env.local`:

```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
META_ACCESS_TOKEN=...
META_PHONE_NUMBER_ID=...
META_APP_SECRET=...
META_VERIFY_TOKEN=...
```

`gpt-4o-mini` cuesta centavos por mes para uso normal (~$0.15 por
millón de tokens de entrada). Si querés otro modelo, cualquier modelo
de chat de OpenAI funciona — solo cambiá `OPENAI_MODEL`.

## Uso en desarrollo

Necesitás dos procesos corriendo en paralelo, en dos terminales:

```bash
# Terminal 1 — el bot de WhatsApp
npm run start:bot

# Terminal 2 — el dashboard
npm run dev
```

Abrí `http://localhost:3000`:

1. Si es la primera vez (no hay sesión guardada en `./auth/`), vas a
   ver una pantalla con un código QR.
2. Escaneá el QR desde tu teléfono: WhatsApp → Dispositivos
   vinculados → Vincular un dispositivo.
3. Al conectar, el dashboard transiciona solo (sin recargar) a la
   vista de conversaciones.
4. En reinicios posteriores del bot, mientras la sesión siga viva en
   WhatsApp, NO se vuelve a pedir QR.

El QR también se imprime como ASCII en la terminal del bot (fallback
de debugging), pero el flujo normal para el usuario final es
escanearlo desde el navegador.

## Uso en producción (un solo proceso)

```bash
npm run build
npm run start:all
```

`start:all` levanta el bot y el servidor Next.js juntos con
`concurrently`.

## Personalizar el comportamiento del bot

El prompt de sistema vive en `src/lib/system-prompt.ts`:

```typescript
export const SYSTEM_PROMPT = `
Eres un asistente virtual amable. Responde en español neutro...
`.trim();
```

Editá ese texto con las instrucciones, tono y reglas de tu negocio.
No hace falta reiniciar nada más que el proceso del bot
(`npm run start:bot`) para que tome efecto.

## Cómo funciona

- **Mensaje entrante** → se guarda en SQLite. Si la conversación está
  en modo `AI`, se llama a la API de OpenAI con el historial reciente
  (20 mensajes) y el system prompt, se guarda la respuesta y se envía
  de vuelta por WhatsApp. Si está en modo `HUMAN`, solo se guarda.
- **Toggle AI/HUMAN** — por conversación, desde el botón arriba del
  panel derecho del dashboard.
- **Mensaje humano desde el dashboard** — se guarda con `role:
  'human'` y se encola en una tabla `outbox`. El proceso del bot
  (que corre separado de Next.js) la revisa cada 2 segundos y envía
  los mensajes pendientes vía Baileys.
- **Borrar conversación** — borra mensajes, outbox pendiente y la
  conversación en una transacción atómica. Pide confirmación antes de
  ejecutar.
- **Desconectar número** — borra la sesión de Baileys (`./auth/`) y
  vuelve a la pantalla de QR.
- El dashboard hace **polling cada 2 segundos** (no WebSocket) a los
  endpoints de estado de conexión, lista de conversaciones y mensajes.

## Deploy en producción (EasyPanel / Railway, sin Docker)

El repo incluye `Procfile`, `nixpacks.toml` y `.nvmrc` para
plataformas con buildpacks (Nixpacks).

**Volúmenes persistentes obligatorios:** `/app/data` y `/app/auth`.
Sin ellos, cada redespliegue borra las conversaciones guardadas Y
obliga a volver a escanear el QR.

Variables de entorno a configurar en la plataforma:

```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```

## ⚠️ Seguridad — el dashboard NO tiene autenticación

Esto es **bloqueante para producción**. El dashboard expone todas las
conversaciones de WhatsApp y permite enviar mensajes haciéndose pasar
por el dueño del número, sin ningún login. Si vas a desplegar esto a
internet:

- Poné Basic Auth o autenticación a nivel de proxy (Nginx, Caddy, o
  el proxy de EasyPanel), **antes** de exponer el puerto, o
- Usá Cloudflare Access (o similar) delante del dominio.

No despliegues esto público sin alguna de las dos capas anteriores.

## Troubleshooting

**El bot entra en loop con `code=440`**
Es `connectionReplaced`. Verificá que `src/lib/baileys/client.ts` use
`Browsers.macOS('Desktop')` (no un fingerprint custom). Si persiste,
en tu teléfono: Configuración → Dispositivos vinculados → borrá
cualquier sesión vieja de pruebas anteriores. Si sigue, probá cambiar
la IP del servidor o esperar 24h.

**Error `code=405` al conectar**
Versión de Baileys desactualizada contra el protocolo de WhatsApp.
`client.ts` ya llama `fetchLatestBaileysVersion()` en cada arranque;
si seguís viendo el error, actualizá la dependencia
`@whiskeysockets/baileys`.

**`code=515` en los logs**
No es un error. Es la señal de pairing exitoso — el bot reconecta
solo.

**El QR no aparece en el dashboard**
El bot pasa de `qr` a `connecting` muy rápido. El endpoint
`/api/connection/status` ya es defensivo (muestra el QR si
`qr_string` existe, aunque el status no sea exactamente `'qr'`). Si
aun así no aparece, revisá que el proceso `npm run start:bot` esté
corriendo.

**El bot tira 429 al llamar al LLM**
Tu cuenta de OpenAI no tiene créditos cargados, o se alcanzó el rate
limit del modelo. Revisá el billing en
https://platform.openai.com/account/billing.

**`OPENAI_API_KEY` llega como `undefined` al bot**
Asegurate de que `scripts/env-loader.ts` sea el **primer** import en
`scripts/start-bot.ts`. Los `import` de ES modules se hoistean al
inicio del archivo sin importar el orden en que los escribiste — si
otro módulo lee `process.env` en su top-level antes de que el loader
corra, va a leer `undefined`.

**Procesos zombies en Windows**
`Ctrl+C` no siempre mata los procesos hijos que lanza `tsx`. Si el
puerto sigue ocupado, matalos manualmente:

```bash
tasklist | findstr node
taskkill /PID <pid> /F
```

**`UNABLE_TO_VERIFY_LEAF_SIGNATURE` en `npm install` (o llamadas a
OpenAI/WhatsApp que fallan con error de certificado)**
Algunos antivirus (Avast/AVG, y similares) instalan un proxy de
inspección HTTPS con su propio certificado raíz. Windows confía en
ese certificado, pero Node.js usa su propio bundle de CAs y lo
rechaza. Node 22+ soporta usar el almacén de certificados del sistema
operativo:

```bash
# Windows (cmd/PowerShell)
set NODE_OPTIONS=--use-system-ca
npm install

# o de forma persistente, agregando la variable de entorno
# NODE_OPTIONS=--use-system-ca en el sistema/usuario
```

Si esto te pasa solo en desarrollo, alcanza con setear la variable
antes de correr `npm install`, `npm run dev` y `npm run start:bot`.
Si vas a desplegar en un servidor sin ese antivirus, normalmente no
hace falta.

## Stack

Next.js 16 (App Router) · TypeScript · React 19 · Tailwind CSS 4 ·
Baileys 6.7+ · better-sqlite3 · pino · qrcode / qrcode-terminal ·
OpenAI SDK · tsx · concurrently

## Mejoras pendientes (v2)

- Soporte de imágenes salientes (enviar PNG de productos).
- Function calling real con `tools` de la API de OpenAI.
- Auto-toggle a modo `HUMAN` cuando el bot detecta una frase
  específica (regex en `handler.ts`), por ejemplo al derivar a un
  asesor humano.
- WebSocket en lugar de polling para actualizaciones en tiempo real.
- Autenticación básica integrada en Next.js (middleware) en lugar de
  depender únicamente del proxy.
- Soporte de mensajes entrantes de audio/imagen/sticker (hoy se
  ignoran).
- Soporte de chats grupales (`@g.us`) — hoy están fuera de scope.
