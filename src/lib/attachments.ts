import { addAttachment, setMode } from "./db";
import { sendTwilioTextMessage } from "./twilio-client";
import { analyzeReceiptImage } from "./vision";

export async function handleIncomingAttachment(
  conversationId: number,
  phone: string,
  mediaUrl: string,
  mediaContentType: string
): Promise<void> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;

  if (!accountSid || !authToken) {
    throw new Error("TWILIO_ACCOUNT_SID o TWILIO_AUTH_TOKEN no configurados");
  }

  const imageResponse = await fetch(mediaUrl, {
    headers: { Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}` },
  });
  if (!imageResponse.ok) {
    throw new Error(`No se pudo descargar la imagen de Twilio: ${imageResponse.status}`);
  }
  const buffer = Buffer.from(await imageResponse.arrayBuffer());
  const base64 = buffer.toString("base64");

  const extracted = await analyzeReceiptImage(base64, mediaContentType);

  await addAttachment(conversationId, mediaUrl, mediaContentType, extracted);
  await setMode(conversationId, "HUMAN");
  await sendTwilioTextMessage(
    phone,
    "¡Recibimos tu imagen! En breve la revisamos y te confirmamos. 🙏"
  );
}
