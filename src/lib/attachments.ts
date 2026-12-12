import { addAttachment, setMode } from "./db";
import { sendTwilioTextMessage, downloadTwilioMedia } from "./twilio-client";
import { analyzeReceiptImage } from "./vision";

export async function handleIncomingAttachment(
  conversationId: number,
  phone: string,
  mediaUrl: string,
  mediaContentType: string
): Promise<void> {
  const buffer = await downloadTwilioMedia(mediaUrl);
  const base64 = buffer.toString("base64");

  const extracted = await analyzeReceiptImage(base64, mediaContentType);

  await addAttachment(conversationId, mediaUrl, mediaContentType, extracted);
  await setMode(conversationId, "HUMAN");
  await sendTwilioTextMessage(
    phone,
    "¡Recibimos tu imagen! En breve la revisamos y te confirmamos. 🙏"
  );
}
