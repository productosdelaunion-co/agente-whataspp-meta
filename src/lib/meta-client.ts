export interface SendMetaTextPayload {
  messaging_product: "whatsapp";
  to: string;
  type: "text";
  text: {
    body: string;
  };
}

export async function sendMetaTextMessage(to: string, body: string): Promise<void> {
  const token = process.env.META_ACCESS_TOKEN;
  const phoneNumberId = process.env.META_PHONE_NUMBER_ID;

  if (!token || !phoneNumberId) {
    throw new Error("META_ACCESS_TOKEN o META_PHONE_NUMBER_ID no configurados");
  }

  const payload: SendMetaTextPayload = {
    messaging_product: "whatsapp",
    to,
    type: "text",
    text: { body },
  };

  const response = await fetch(`https://graph.facebook.com/v22.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Meta API error ${response.status}: ${detail}`);
  }
}
