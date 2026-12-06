import { getClient } from "./llm";
import type { ExtractedReceiptData } from "./db";

const PROMPT = `Mirá esta imagen que un cliente mandó por WhatsApp a un negocio de venta de licores artesanales.

Decidí si es:
- "voucher": un comprobante de pago (transferencia bancaria, Nequi, Daviplata, consignación, etc.)
- "shipping_guide": una guía de envío o etiqueta de una transportadora (con número de guía/tracking)
- "unknown": si no es ninguna de las dos (por ejemplo una foto cualquiera, un producto, etc.)

Extraé lo que puedas ver en la imagen:
- Si es "voucher": el monto (solo el número, sin símbolos de moneda ni puntos/comas de miles) y la fecha y referencia de la transacción si aparecen.
- Si es "shipping_guide": el número de guía/tracking como "reference", y la transportadora si aparece.

Respondé únicamente con un JSON de este formato, sin texto adicional:
{
  "kind": "voucher" | "shipping_guide" | "unknown",
  "amount": number | null,
  "reference": string | null,
  "date": string | null,
  "explanation": string
}

"explanation" es una frase corta en español, en lenguaje natural, para que el dueño del negocio entienda de un vistazo qué es la imagen (ej: "Transferencia Nequi de $150.000 el 5 de dic, referencia 123456." o "Guía de envío de Servientrega, número 987654321.").`;

export async function analyzeReceiptImage(
  base64: string,
  mimeType: string
): Promise<ExtractedReceiptData> {
  const client = getClient();
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  const completion = await client.chat.completions.create({
    model,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: PROMPT },
          { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } },
        ],
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? "{}";

  try {
    const parsed = JSON.parse(raw);
    const kind = parsed.kind === "voucher" || parsed.kind === "shipping_guide" ? parsed.kind : "unknown";
    const amount = typeof parsed.amount === "number" ? parsed.amount : null;
    const reference = typeof parsed.reference === "string" ? parsed.reference : null;
    const date = typeof parsed.date === "string" ? parsed.date : null;
    const explanation = typeof parsed.explanation === "string" ? parsed.explanation : "";
    return { kind, amount, reference, date, explanation };
  } catch {
    return { kind: "unknown", amount: null, reference: null, date: null, explanation: raw };
  }
}
