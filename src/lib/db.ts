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

      ALTER TABLE conversations
        ADD COLUMN IF NOT EXISTS stage TEXT NOT NULL DEFAULT 'NUEVO'
          CHECK (stage IN ('NUEVO','COTIZANDO','PEDIDO_CONFIRMADO','PAGADO','ENVIADO','ENTREGADO','PERDIDO'));

      ALTER TABLE conversations
        ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}';

      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        conversation_id INTEGER NOT NULL REFERENCES conversations(id),
        role TEXT CHECK(role IN ('user','assistant','human')) NOT NULL,
        content TEXT NOT NULL,
        created_at BIGINT NOT NULL DEFAULT extract(epoch from now())::bigint
      );

      CREATE INDEX IF NOT EXISTS idx_messages_conv
        ON messages(conversation_id, created_at);

      ALTER TABLE messages
        ADD COLUMN IF NOT EXISTS media_url TEXT,
        ADD COLUMN IF NOT EXISTS media_content_type TEXT;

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

      CREATE TABLE IF NOT EXISTS conversation_notes (
        id SERIAL PRIMARY KEY,
        conversation_id INTEGER NOT NULL REFERENCES conversations(id),
        content TEXT NOT NULL,
        created_at BIGINT NOT NULL DEFAULT extract(epoch from now())::bigint
      );

      CREATE INDEX IF NOT EXISTS idx_notes_conv
        ON conversation_notes(conversation_id, created_at);

      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        conversation_id INTEGER NOT NULL REFERENCES conversations(id),
        description TEXT NOT NULL,
        amount NUMERIC(12,2) NOT NULL,
        created_at BIGINT NOT NULL DEFAULT extract(epoch from now())::bigint
      );

      CREATE INDEX IF NOT EXISTS idx_orders_conv ON orders(conversation_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);

      CREATE TABLE IF NOT EXISTS attachments (
        id SERIAL PRIMARY KEY,
        conversation_id INTEGER NOT NULL REFERENCES conversations(id),
        media_url TEXT NOT NULL,
        media_content_type TEXT NOT NULL,
        kind TEXT CHECK(kind IN ('voucher','shipping_guide','unknown')) NOT NULL DEFAULT 'unknown',
        extracted_amount NUMERIC(12,2),
        extracted_reference TEXT,
        extracted_date TEXT,
        explanation TEXT,
        review_status TEXT CHECK(review_status IN ('pending','confirmed','rejected')) NOT NULL DEFAULT 'pending',
        created_at BIGINT NOT NULL DEFAULT extract(epoch from now())::bigint
      );

      CREATE INDEX IF NOT EXISTS idx_attachments_conv ON attachments(conversation_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_attachments_pending ON attachments(review_status) WHERE review_status = 'pending';

      CREATE TABLE IF NOT EXISTS push_subscriptions (
        id SERIAL PRIMARY KEY,
        endpoint TEXT UNIQUE NOT NULL,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        created_at BIGINT NOT NULL DEFAULT extract(epoch from now())::bigint
      );

      CREATE TABLE IF NOT EXISTS catalog_products (
        id SERIAL PRIMARY KEY,
        key TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        active BOOLEAN NOT NULL DEFAULT true,
        created_at BIGINT NOT NULL DEFAULT extract(epoch from now())::bigint
      );

      CREATE TABLE IF NOT EXISTS catalog_presentations (
        id SERIAL PRIMARY KEY,
        product_id INTEGER NOT NULL REFERENCES catalog_products(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        price NUMERIC(12,2) NOT NULL,
        group_label TEXT NOT NULL DEFAULT '',
        note TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at BIGINT NOT NULL DEFAULT extract(epoch from now())::bigint,
        UNIQUE (product_id, label, group_label)
      );

      CREATE INDEX IF NOT EXISTS idx_catalog_presentations_product
        ON catalog_presentations(product_id, sort_order);

      -- Siembra inicial: migra el catálogo que antes vivía como texto fijo en
      -- system-prompt.ts. Usa ON CONFLICT DO NOTHING para correr una sola vez
      -- y nunca pisar ediciones posteriores del dueño desde el dashboard.
      INSERT INTO catalog_products (key, name, sort_order) VALUES
        ('vino_abocado', 'Vino abocado', 10),
        ('vino_aperitivo_frutas', 'Vino aperitivo de frutas', 20),
        ('vino_blanco', 'Vino blanco', 30),
        ('vino_rosado', 'Vino rosado', 40),
        ('vino_tinto_dulce', 'Vino tinto dulce', 50),
        ('vino_isabella', 'Vino Isabella', 60),
        ('jerez_espanol', 'Jerez Español Añejo', 70),
        ('nectar_isabella', 'Néctar de uva Isabella', 80),
        ('crema_whisky', 'Crema de whisky', 90),
        ('arequipe', 'Arequipe', 100)
      ON CONFLICT (key) DO NOTHING;

      INSERT INTO catalog_presentations (product_id, label, price, group_label, note, sort_order)
      SELECT p.id, v.label, v.price, v.group_label, v.note, v.sort_order
      FROM (VALUES
        ('vino_abocado', '1 litro', 8500, '', NULL, 10),
        ('vino_abocado', '2 litros', 16000, '', NULL, 20),
        ('vino_abocado', '4 litros', 32000, '', NULL, 30),
        ('vino_abocado', '5 litros', 40000, '', NULL, 40),
        ('vino_abocado', '20 litros', 160000, '', NULL, 50),
        ('vino_abocado', 'Caja de 10 litros', 85000, 'Cajas para eventos', NULL, 60),
        ('vino_abocado', 'Caja de 15 litros', 127500, 'Cajas para eventos', NULL, 70),
        ('vino_abocado', 'Caja de 20 litros', 170000, 'Cajas para eventos', NULL, 80),
        ('vino_abocado', 'Caja de 25 litros', 212500, 'Cajas para eventos', NULL, 90),

        ('vino_aperitivo_frutas', '1 litro', 9500, '', NULL, 10),
        ('vino_aperitivo_frutas', '2 litros', 19000, '', NULL, 20),
        ('vino_aperitivo_frutas', '4 litros', 38000, '', NULL, 30),
        ('vino_aperitivo_frutas', '5 litros', 47500, '', NULL, 40),
        ('vino_aperitivo_frutas', '20 litros', 190000, '', NULL, 50),

        ('vino_blanco', '1 litro', 8500, '', NULL, 10),
        ('vino_blanco', '2 litros', 16000, '', NULL, 20),
        ('vino_blanco', '4 litros', 32000, '', NULL, 30),
        ('vino_blanco', '5 litros', 40000, '', NULL, 40),
        ('vino_blanco', '20 litros', 160000, '', NULL, 50),
        ('vino_blanco', 'Caja de 10 litros', 85000, '', NULL, 60),
        ('vino_blanco', 'Caja de 15 litros', 127500, '', NULL, 70),
        ('vino_blanco', 'Caja de 20 litros', 170000, '', NULL, 80),
        ('vino_blanco', 'Caja de 25 litros', 212500, '', NULL, 90),

        ('vino_rosado', '1 litro', 8500, '', NULL, 10),
        ('vino_rosado', '2 litros', 16000, '', NULL, 20),
        ('vino_rosado', '4 litros', 32000, '', NULL, 30),
        ('vino_rosado', '5 litros', 40000, '', NULL, 40),
        ('vino_rosado', '20 litros', 160000, '', NULL, 50),
        ('vino_rosado', 'Caja de 10 litros', 85000, '', NULL, 60),
        ('vino_rosado', 'Caja de 15 litros', 127500, '', NULL, 70),
        ('vino_rosado', 'Caja de 20 litros', 170000, '', NULL, 80),
        ('vino_rosado', 'Caja de 25 litros', 212500, '', NULL, 90),

        ('vino_tinto_dulce', 'Litro', 8500, '', NULL, 10),

        ('vino_isabella', 'Litro', 20000, '', NULL, 10),

        ('jerez_espanol', 'Litro', 10000, '', NULL, 10),

        ('nectar_isabella', 'Litro', 9000, '', NULL, 10),

        ('crema_whisky', '1 litro', 18000, '', 'Presentación de litro', 10),
        ('crema_whisky', '750 ml', 20000, '', 'Botella de vidrio', 20),
        ('crema_whisky', '400 ml', 9500, '', 'Caneca plástica', 30),

        ('arequipe', 'Libra', 10000, '', NULL, 10),
        ('arequipe', 'Media libra', 6500, '', NULL, 20)
      ) AS v(key, label, price, group_label, note, sort_order)
      JOIN catalog_products p ON p.key = v.key
      ON CONFLICT (product_id, label, group_label) DO NOTHING;
    `.simple().then(() => undefined);
  }
  return ready;
}

export type ConversationMode = "AI" | "HUMAN";

export const STAGE_VALUES = [
  "NUEVO",
  "COTIZANDO",
  "PEDIDO_CONFIRMADO",
  "PAGADO",
  "ENVIADO",
  "ENTREGADO",
  "PERDIDO",
] as const;

export type ConversationStage = (typeof STAGE_VALUES)[number];

export interface Conversation {
  id: number;
  phone: string;
  name: string | null;
  mode: ConversationMode;
  stage: ConversationStage;
  tags: string[];
  last_message_at: number | null;
  created_at: number;
}

export interface ConversationWithPreview extends Conversation {
  last_message_preview: string | null;
}

export interface ConversationNote {
  id: number;
  conversation_id: number;
  content: string;
  created_at: number;
}

export interface Order {
  id: number;
  conversation_id: number;
  description: string;
  amount: number;
  created_at: number;
}

export type AttachmentKind = "voucher" | "shipping_guide" | "unknown";
export type AttachmentReviewStatus = "pending" | "confirmed" | "rejected";

export interface Attachment {
  id: number;
  conversation_id: number;
  media_url: string;
  media_content_type: string;
  kind: AttachmentKind;
  extracted_amount: number | null;
  extracted_reference: string | null;
  extracted_date: string | null;
  explanation: string | null;
  review_status: AttachmentReviewStatus;
  created_at: number;
}

export interface ExtractedReceiptData {
  kind: AttachmentKind;
  amount: number | null;
  reference: string | null;
  date: string | null;
  explanation: string;
}

export type MessageRole = "user" | "assistant" | "human";

export interface Message {
  id: number;
  conversation_id: number;
  role: MessageRole;
  content: string;
  media_url: string | null;
  media_content_type: string | null;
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
  content: string,
  mediaUrl: string | null = null,
  mediaContentType: string | null = null
): Promise<Message> {
  await ensureSchema();

  return sql.begin(async (tx) => {
    const [message] = await tx<
      Message[]
    >`INSERT INTO messages (conversation_id, role, content, media_url, media_content_type)
      VALUES (${conversationId}, ${role}, ${content}, ${mediaUrl}, ${mediaContentType}) RETURNING *`;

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

export async function getLastInboundMessageAt(conversationId: number): Promise<number | null> {
  await ensureSchema();
  const [row] = await sql<
    { created_at: number }[]
  >`SELECT created_at FROM messages WHERE conversation_id = ${conversationId} AND role = 'user'
    ORDER BY created_at DESC LIMIT 1`;
  return row?.created_at ?? null;
}

export async function setMode(conversationId: number, mode: ConversationMode): Promise<void> {
  await ensureSchema();
  await sql`UPDATE conversations SET mode = ${mode} WHERE id = ${conversationId}`;
}

export async function setStage(conversationId: number, stage: ConversationStage): Promise<void> {
  await ensureSchema();
  await sql`UPDATE conversations SET stage = ${stage} WHERE id = ${conversationId}`;
}

export async function setTags(conversationId: number, tags: string[]): Promise<void> {
  await ensureSchema();
  await sql`UPDATE conversations SET tags = ${tags}::text[] WHERE id = ${conversationId}`;
}

export async function getAllTags(): Promise<string[]> {
  await ensureSchema();
  const rows = await sql<
    { tag: string }[]
  >`SELECT DISTINCT unnest(tags) AS tag FROM conversations ORDER BY tag`;
  return rows.map((r) => r.tag);
}

export async function addNote(conversationId: number, content: string): Promise<ConversationNote> {
  await ensureSchema();
  const [note] = await sql<
    ConversationNote[]
  >`INSERT INTO conversation_notes (conversation_id, content) VALUES (${conversationId}, ${content}) RETURNING *`;
  return note;
}

export async function getNotes(conversationId: number): Promise<ConversationNote[]> {
  await ensureSchema();
  return sql<
    ConversationNote[]
  >`SELECT * FROM conversation_notes WHERE conversation_id = ${conversationId} ORDER BY created_at DESC, id DESC`;
}

export async function deleteNote(id: number): Promise<void> {
  await ensureSchema();
  await sql`DELETE FROM conversation_notes WHERE id = ${id}`;
}

export async function addOrder(
  conversationId: number,
  description: string,
  amount: number
): Promise<Order> {
  await ensureSchema();
  const [row] = await sql<
    Order[]
  >`INSERT INTO orders (conversation_id, description, amount) VALUES (${conversationId}, ${description}, ${amount}) RETURNING *`;
  return { ...row, amount: Number(row.amount) };
}

export async function getOrders(conversationId: number): Promise<Order[]> {
  await ensureSchema();
  const rows = await sql<
    Order[]
  >`SELECT * FROM orders WHERE conversation_id = ${conversationId} ORDER BY created_at DESC, id DESC`;
  return rows.map((row) => ({ ...row, amount: Number(row.amount) }));
}

export async function deleteOrder(id: number): Promise<void> {
  await ensureSchema();
  await sql`DELETE FROM orders WHERE id = ${id}`;
}

export interface SalesSummary {
  totalAll: number;
  totalThisMonth: number;
  countByStage: Record<ConversationStage, number>;
}

export async function getSalesSummary(): Promise<SalesSummary> {
  await ensureSchema();

  const [totals] = await sql<{ total_all: number; total_this_month: number }[]>`
    SELECT
      COALESCE(SUM(amount), 0)::float8 AS total_all,
      COALESCE(
        SUM(amount) FILTER (
          WHERE created_at >= extract(epoch from date_trunc('month', now()))::bigint
        ),
        0
      )::float8 AS total_this_month
    FROM orders
  `;

  const stageRows = await sql<
    { stage: ConversationStage; count: number }[]
  >`SELECT stage, COUNT(*)::int AS count FROM conversations GROUP BY stage`;

  const countByStage = STAGE_VALUES.reduce((acc, stage) => {
    acc[stage] = 0;
    return acc;
  }, {} as Record<ConversationStage, number>);

  for (const row of stageRows) {
    countByStage[row.stage] = row.count;
  }

  return {
    totalAll: Number(totals.total_all),
    totalThisMonth: Number(totals.total_this_month),
    countByStage,
  };
}

function mapAttachmentRow(row: Attachment): Attachment {
  return { ...row, extracted_amount: row.extracted_amount === null ? null : Number(row.extracted_amount) };
}

export async function addAttachment(
  conversationId: number,
  mediaUrl: string,
  mediaContentType: string,
  extracted: ExtractedReceiptData
): Promise<Attachment> {
  await ensureSchema();
  const [row] = await sql<Attachment[]>`
    INSERT INTO attachments (
      conversation_id, media_url, media_content_type, kind,
      extracted_amount, extracted_reference, extracted_date, explanation
    ) VALUES (
      ${conversationId}, ${mediaUrl}, ${mediaContentType}, ${extracted.kind},
      ${extracted.amount}, ${extracted.reference}, ${extracted.date}, ${extracted.explanation}
    ) RETURNING *
  `;
  return mapAttachmentRow(row);
}

export async function getAttachmentById(id: number): Promise<Attachment | null> {
  await ensureSchema();
  const [row] = await sql<Attachment[]>`SELECT * FROM attachments WHERE id = ${id}`;
  return row ? mapAttachmentRow(row) : null;
}

export async function getAttachmentsForConversation(conversationId: number): Promise<Attachment[]> {
  await ensureSchema();
  const rows = await sql<
    Attachment[]
  >`SELECT * FROM attachments WHERE conversation_id = ${conversationId} ORDER BY created_at DESC, id DESC`;
  return rows.map(mapAttachmentRow);
}

export async function getPendingAttachments(): Promise<
  (Attachment & { phone: string; name: string | null })[]
> {
  await ensureSchema();
  const rows = await sql<(Attachment & { phone: string; name: string | null })[]>`
    SELECT a.*, c.phone, c.name
    FROM attachments a
    JOIN conversations c ON c.id = a.conversation_id
    WHERE a.review_status = 'pending'
    ORDER BY a.created_at ASC
  `;
  return rows.map((row) => ({ ...mapAttachmentRow(row), phone: row.phone, name: row.name }));
}

export async function confirmAttachment(
  id: number,
  overrides?: { amount?: number; description?: string; reference?: string }
): Promise<void> {
  await ensureSchema();
  const attachment = await getAttachmentById(id);
  if (!attachment) return;

  if (attachment.kind === "voucher") {
    const amount = overrides?.amount ?? attachment.extracted_amount;
    if (amount !== null && amount !== undefined) {
      await addOrder(
        attachment.conversation_id,
        overrides?.description ?? "Comprobante de pago (WhatsApp)",
        amount
      );
    }
    await setStage(attachment.conversation_id, "PAGADO");
  } else if (attachment.kind === "shipping_guide") {
    const reference = overrides?.reference ?? attachment.extracted_reference;
    await addNote(attachment.conversation_id, `Guía de envío: ${reference ?? "(sin número)"}`);
    await setStage(attachment.conversation_id, "ENVIADO");
  }

  await sql`UPDATE attachments SET review_status = 'confirmed' WHERE id = ${id}`;
}

export async function rejectAttachment(id: number): Promise<void> {
  await ensureSchema();
  await sql`UPDATE attachments SET review_status = 'rejected' WHERE id = ${id}`;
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

export interface PushSubscriptionRow {
  id: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: number;
}

export async function addPushSubscription(
  endpoint: string,
  p256dh: string,
  auth: string
): Promise<void> {
  await ensureSchema();
  await sql`
    INSERT INTO push_subscriptions (endpoint, p256dh, auth)
    VALUES (${endpoint}, ${p256dh}, ${auth})
    ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth
  `;
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  await ensureSchema();
  await sql`DELETE FROM push_subscriptions WHERE endpoint = ${endpoint}`;
}

export async function getPushSubscriptions(): Promise<PushSubscriptionRow[]> {
  await ensureSchema();
  return sql<PushSubscriptionRow[]>`SELECT * FROM push_subscriptions`;
}

export interface CatalogProduct {
  id: number;
  key: string;
  name: string;
  sort_order: number;
  active: boolean;
}

export interface CatalogPresentation {
  id: number;
  product_id: number;
  label: string;
  price: number;
  group_label: string;
  note: string | null;
  sort_order: number;
}

export interface CatalogProductWithPresentations extends CatalogProduct {
  presentations: CatalogPresentation[];
}

export async function getCatalogProducts(): Promise<CatalogProductWithPresentations[]> {
  await ensureSchema();
  const products = await sql<CatalogProduct[]>`
    SELECT * FROM catalog_products ORDER BY sort_order, id`;
  const presentations = await sql<CatalogPresentation[]>`
    SELECT * FROM catalog_presentations ORDER BY product_id, sort_order, id`;
  return products.map((p) => ({
    ...p,
    presentations: presentations
      .filter((pr) => pr.product_id === p.id)
      .map((pr) => ({ ...pr, price: Number(pr.price) })),
  }));
}

export async function getCatalogProductByKey(
  key: string
): Promise<CatalogProductWithPresentations | null> {
  const products = await getCatalogProducts();
  return products.find((p) => p.key === key) ?? null;
}

export async function createCatalogProduct(key: string, name: string): Promise<CatalogProduct> {
  await ensureSchema();
  const [row] = await sql<
    CatalogProduct[]
  >`INSERT INTO catalog_products (key, name) VALUES (${key}, ${name}) RETURNING *`;
  return row;
}

export async function updateCatalogProduct(
  id: number,
  fields: { name?: string; sortOrder?: number; active?: boolean }
): Promise<void> {
  await ensureSchema();
  if (fields.name !== undefined) {
    await sql`UPDATE catalog_products SET name = ${fields.name} WHERE id = ${id}`;
  }
  if (fields.sortOrder !== undefined) {
    await sql`UPDATE catalog_products SET sort_order = ${fields.sortOrder} WHERE id = ${id}`;
  }
  if (fields.active !== undefined) {
    await sql`UPDATE catalog_products SET active = ${fields.active} WHERE id = ${id}`;
  }
}

export async function deleteCatalogProduct(id: number): Promise<void> {
  await ensureSchema();
  await sql`DELETE FROM catalog_products WHERE id = ${id}`;
}

export async function addCatalogPresentation(
  productId: number,
  fields: { label: string; price: number; groupLabel?: string; note?: string | null; sortOrder?: number }
): Promise<CatalogPresentation> {
  await ensureSchema();
  const [row] = await sql<CatalogPresentation[]>`
    INSERT INTO catalog_presentations (product_id, label, price, group_label, note, sort_order)
    VALUES (
      ${productId}, ${fields.label}, ${fields.price},
      ${fields.groupLabel ?? ""}, ${fields.note ?? null}, ${fields.sortOrder ?? 0}
    )
    RETURNING *`;
  return { ...row, price: Number(row.price) };
}

export async function updateCatalogPresentation(
  id: number,
  fields: { label?: string; price?: number; groupLabel?: string; note?: string | null }
): Promise<void> {
  await ensureSchema();
  if (fields.label !== undefined) {
    await sql`UPDATE catalog_presentations SET label = ${fields.label} WHERE id = ${id}`;
  }
  if (fields.price !== undefined) {
    await sql`UPDATE catalog_presentations SET price = ${fields.price} WHERE id = ${id}`;
  }
  if (fields.groupLabel !== undefined) {
    await sql`UPDATE catalog_presentations SET group_label = ${fields.groupLabel} WHERE id = ${id}`;
  }
  if (fields.note !== undefined) {
    await sql`UPDATE catalog_presentations SET note = ${fields.note} WHERE id = ${id}`;
  }
}

export async function deleteCatalogPresentation(id: number): Promise<void> {
  await ensureSchema();
  await sql`DELETE FROM catalog_presentations WHERE id = ${id}`;
}

export default sql;
