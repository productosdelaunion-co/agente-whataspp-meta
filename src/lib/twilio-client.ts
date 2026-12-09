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
