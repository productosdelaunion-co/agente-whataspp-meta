import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { ssl: "require", onnotice: () => {} });

let ready: Promise<void> | null = null;

function ensureSchema(): Promise<void> {
  if (!ready) {
    ready = sql`
      CREATE TABLE IF NOT EXISTS conversations (
        id SERIAL PRIMARY KEY,
        phone TEXT UNIQUE NOT NULL,
        name TEXT,
        mode TEXT CHECK(mode IN ('AI','HUMAN')) NOT NULL DEFAULT 'AI',
        last_message_at BIGINT,
        created_at BIGINT NOT NULL DEFAULT extract(epoch from now())::bigint
      );

      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        conversation_id INTEGER NOT NULL REFERENCES conversations(id),
        role TEXT CHECK(role IN ('user','assistant','human')) NOT NULL,
        content TEXT NOT NULL,
        created_at BIGINT NOT NULL DEFAULT extract(epoch from now())::bigint
      );

      CREATE INDEX IF NOT EXISTS idx_messages_conv
        ON messages(conversation_id, created_at);

      CREATE TABLE IF NOT EXISTS connection_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        status TEXT CHECK(status IN ('disconnected','qr','connecting','connected'))
          NOT NULL DEFAULT 'disconnected',
        qr_string TEXT,
        phone TEXT,
        updated_at BIGINT NOT NULL DEFAULT extract(epoch from now())::bigint
      );

      INSERT INTO connection_state (id, status) VALUES (1, 'disconnected')
        ON CONFLICT (id) DO NOTHING;

      CREATE TABLE IF NOT EXISTS outbox (
        id SERIAL PRIMARY KEY,
        conversation_id INTEGER NOT NULL,
        phone TEXT NOT NULL,
        content TEXT NOT NULL,
        sent INTEGER NOT NULL DEFAULT 0,
        created_at BIGINT NOT NULL DEFAULT extract(epoch from now())::bigint
      );

      CREATE INDEX IF NOT EXISTS idx_outbox_pending
        ON outbox(sent, created_at);
    `.simple().then(() => undefined);
  }
  return ready;
}

export type ConversationMode = "AI" | "HUMAN";

export interface Conversation {
  id: number;
  phone: string;
  name: string | null;
  mode: ConversationMode;
  last_message_at: number | null;
  created_at: number;
}

export interface ConversationWithPreview extends Conversation {
  last_message_preview: string | null;
}

export type MessageRole = "user" | "assistant" | "human";

export interface Message {
  id: number;
  conversation_id: number;
  role: MessageRole;
  content: string;
  created_at: number;
}

export type ConnectionStatus = "disconnected" | "qr" | "connecting" | "connected";

export interface ConnectionState {
  id: 1;
  status: ConnectionStatus;
  qr_string: string | null;
  phone: string | null;
  updated_at: number;
}

export interface OutboxItem {
  id: number;
  conversation_id: number;
  phone: string;
  content: string;
  sent: number;
  created_at: number;
}

export async function getOrCreateConversation(
  phone: string,
  name?: string | null
): Promise<Conversation> {
  await ensureSchema();

  const [existing] = await sql<
    Conversation[]
  >`SELECT * FROM conversations WHERE phone = ${phone}`;

  if (existing) {
    if (name && existing.name !== name) {
      await sql`UPDATE conversations SET name = ${name} WHERE id = ${existing.id}`;
      existing.name = name;
    }
    return existing;
  }

  const [created] = await sql<
    Conversation[]
  >`INSERT INTO conversations (phone, name) VALUES (${phone}, ${name ?? null}) RETURNING *`;

  return created;
}

export async function getConversationById(id: number): Promise<Conversation | null> {
  await ensureSchema();
  const [row] = await sql<Conversation[]>`SELECT * FROM conversations WHERE id = ${id}`;
  return row ?? null;
}

export async function insertMessage(
  conversationId: number,
  role: MessageRole,
  content: string
): Promise<Message> {
  await ensureSchema();

  return sql.begin(async (tx) => {
    const [message] = await tx<
      Message[]
    >`INSERT INTO messages (conversation_id, role, content) VALUES (${conversationId}, ${role}, ${content}) RETURNING *`;

    await tx`UPDATE conversations SET last_message_at = extract(epoch from now())::bigint WHERE id = ${conversationId}`;

    return message;
  });
}

export async function getMessages(conversationId: number, limit = 50): Promise<Message[]> {
  await ensureSchema();
  const rows = await sql<
    Message[]
  >`SELECT * FROM messages WHERE conversation_id = ${conversationId} ORDER BY created_at DESC, id DESC LIMIT ${limit}`;
  return rows.reverse();
}

export async function getRecentHistory(conversationId: number, limit = 20): Promise<Message[]> {
  return getMessages(conversationId, limit);
}

export async function setMode(conversationId: number, mode: ConversationMode): Promise<void> {
  await ensureSchema();
  await sql`UPDATE conversations SET mode = ${mode} WHERE id = ${conversationId}`;
}

export async function listConversations(): Promise<ConversationWithPreview[]> {
  await ensureSchema();
  return sql<ConversationWithPreview[]>`
    SELECT
      c.*,
      (SELECT m.content FROM messages m
        WHERE m.conversation_id = c.id
        ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_message_preview
    FROM conversations c
    ORDER BY c.last_message_at IS NULL, c.last_message_at DESC
  `;
}

export async function getConnectionState(): Promise<ConnectionState> {
  await ensureSchema();
  const [row] = await sql<
    ConnectionState[]
  >`SELECT * FROM connection_state WHERE id = 1`;
  return row;
}

export async function setConnectionState(update: {
  status?: ConnectionStatus;
  qr_string?: string | null;
  phone?: string | null;
}): Promise<void> {
  await ensureSchema();
  const current = await getConnectionState();

  const status = update.status !== undefined ? update.status : current.status;
  const qrString = update.qr_string !== undefined ? update.qr_string : current.qr_string;
  const phone = update.phone !== undefined ? update.phone : current.phone;

  await sql`
    UPDATE connection_state
    SET status = ${status}, qr_string = ${qrString}, phone = ${phone}, updated_at = extract(epoch from now())::bigint
    WHERE id = 1
  `;
}

export async function enqueueOutbox(
  conversationId: number,
  phone: string,
  content: string
): Promise<void> {
  await ensureSchema();
  await sql`INSERT INTO outbox (conversation_id, phone, content) VALUES (${conversationId}, ${phone}, ${content})`;
}

export async function getPendingOutbox(limit = 20): Promise<OutboxItem[]> {
  await ensureSchema();
  return sql<
    OutboxItem[]
  >`SELECT * FROM outbox WHERE sent = 0 ORDER BY created_at ASC LIMIT ${limit}`;
}

export async function markOutboxSent(id: number): Promise<void> {
  await ensureSchema();
  await sql`UPDATE outbox SET sent = 1 WHERE id = ${id}`;
}

export async function deleteConversation(id: number): Promise<void> {
  await ensureSchema();
  await sql.begin(async (tx) => {
    await tx`DELETE FROM messages WHERE conversation_id = ${id}`;
    await tx`DELETE FROM outbox WHERE conversation_id = ${id} AND sent = 0`;
    await tx`DELETE FROM conversations WHERE id = ${id}`;
  });
}

export default sql;
