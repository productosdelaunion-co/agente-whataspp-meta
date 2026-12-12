export async function downloadTwilioMedia(mediaUrl: string): Promise<Buffer> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;

  if (!accountSid || !authToken) {
    throw new Error("TWILIO_ACCOUNT_SID o TWILIO_AUTH_TOKEN no configurados");
  }

  const response = await fetch(mediaUrl, {
    headers: { Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}` },
  });
  if (!response.ok) {
    throw new Error(`No se pudo descargar la imagen de Twilio: ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

export async function sendTwilioTextMessage(
  to: string,
  body: string,
  mediaUrl?: string
): Promise<void> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER;

  if (!accountSid || !authToken || !fromNumber) {
    throw new Error(
      "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN o TWILIO_WHATSAPP_NUMBER no configurados"
    );
  }

  // Respuesta dentro de la ventana de 24h de servicio al cliente: se puede
  // enviar texto libre, sin plantilla aprobada por Meta (esa solo hace falta
  // para mensajes que inicia el negocio fuera de esa ventana).
  const params = new URLSearchParams({
    From: fromNumber,
    To: `whatsapp:${to}`,
  });
  if (body) params.set("Body", body);
  if (mediaUrl) params.set("MediaUrl", mediaUrl);

  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Twilio API error ${response.status}: ${detail}`);
  }
}

// Mensaje iniciado por el negocio fuera de la ventana de 24h: WhatsApp exige
// una plantilla (Content Template) ya aprobada por Meta en vez de texto libre.
export async function sendTwilioTemplateMessage(
  to: string,
  contentSid: string,
  contentVariables: Record<string, string>
): Promise<void> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER;

  if (!accountSid || !authToken || !fromNumber) {
    throw new Error(
      "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN o TWILIO_WHATSAPP_NUMBER no configurados"
    );
  }

  const params = new URLSearchParams({
    From: fromNumber,
    To: `whatsapp:${to}`,
    ContentSid: contentSid,
    ContentVariables: JSON.stringify(contentVariables),
  });

  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Twilio API error ${response.status}: ${detail}`);
  }
}
