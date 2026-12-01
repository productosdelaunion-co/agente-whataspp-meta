export const metadata = {
  title: "Política de privacidad — Asistente 315",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12 text-gray-800">
      <h1 className="text-2xl font-bold">Política de privacidad</h1>
      <p className="mt-2 text-sm text-gray-500">Última actualización: septiembre de 2026</p>

      <p className="mt-6">
        Este servicio ("Asistente 315") es un asistente virtual que responde
        mensajes de WhatsApp en nombre de Productos de la Unión Valle,
        utilizando la API de WhatsApp Business de Meta y un modelo de
        lenguaje (LLM) para generar respuestas automáticas.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Qué datos recibimos</h2>
      <p className="mt-2">
        Cuando nos escribís por WhatsApp, recibimos tu número de teléfono, tu
        nombre de perfil de WhatsApp (si está disponible) y el contenido de
        los mensajes que enviás. No recolectamos datos de otras fuentes.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Cómo usamos tus datos</h2>
      <p className="mt-2">
        Usamos el contenido de la conversación únicamente para generar y
        enviarte una respuesta, y para que un miembro humano del equipo
        pueda intervenir en la conversación si es necesario. Los mensajes se
        almacenan para mantener el historial de la conversación mientras nos
        estés escribiendo.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Con quién compartimos datos</h2>
      <p className="mt-2">
        El contenido de tus mensajes se envía a un proveedor externo de
        modelos de lenguaje (OpenAI) únicamente para generar la respuesta.
        No vendemos ni compartimos tus datos con terceros para fines
        publicitarios.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Cuánto tiempo conservamos tus datos</h2>
      <p className="mt-2">
        Conservamos el historial de la conversación mientras mantengas
        contacto activo con nosotros. Podés solicitar la eliminación de tus
        datos escribiéndonos al correo de contacto que figura abajo.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Contacto</h2>
      <p className="mt-2">
        Para consultas sobre esta política o para solicitar la eliminación
        de tus datos, escribinos a{" "}
        <a className="underline" href="mailto:productosdelaunion@hotmail.com">
          productosdelaunion@hotmail.com
        </a>
        .
      </p>
    </main>
  );
}
