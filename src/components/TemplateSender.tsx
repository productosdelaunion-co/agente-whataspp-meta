"use client";

import { useState } from "react";

type TemplateKey = "quote_followup" | "shipping_update";

const TEMPLATE_LABELS: Record<TemplateKey, string> = {
  quote_followup: "Seguimiento de cotización",
  shipping_update: "Actualización de envío (con foto)",
};

const MAX_FILE_SIZE = 16 * 1024 * 1024;

interface TemplateSenderProps {
  conversationId: number;
  defaultName: string;
  onSent: () => void;
}

export default function TemplateSender({ conversationId, defaultName, onSent }: TemplateSenderProps) {
  const [templateKey, setTemplateKey] = useState<TemplateKey>("quote_followup");
  const [name, setName] = useState(defaultName);
  const [quoteDescription, setQuoteDescription] = useState("");
  const [photo, setPhoto] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > MAX_FILE_SIZE) {
      setError("El archivo supera el límite de 16 MB.");
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.url) {
        setPhoto({ url: data.url, name: file.name });
      } else {
        setError(data?.error || "No se pudo subir el archivo.");
      }
    } catch {
      setError("No se pudo subir el archivo.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSend() {
    if (sending) return;

    const variables: Record<string, string> =
      templateKey === "quote_followup"
        ? { "1": name.trim(), "2": quoteDescription.trim() }
        : { "1": name.trim(), "2": photo?.url ?? "" };

    if (!variables["1"] || !variables["2"]) {
      setError("Completá todos los campos antes de enviar.");
      return;
    }

    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/templates/send/${conversationId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ template: templateKey, variables }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        setQuoteDescription("");
        setPhoto(null);
        onSent();
      } else {
        setError(data?.error || "No se pudo enviar la plantilla.");
      }
    } catch {
      setError("No se pudo enviar la plantilla.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-3">
      <p className="text-sm text-amber-800">
        Pasaron más de 24h desde el último mensaje del cliente: WhatsApp exige usar una plantilla aprobada por Meta
        para escribirle primero.
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <select
        value={templateKey}
        onChange={(e) => setTemplateKey(e.target.value as TemplateKey)}
        className="rounded-md border border-gray-300 px-2 py-1.5 text-sm"
      >
        {(Object.keys(TEMPLATE_LABELS) as TemplateKey[]).map((key) => (
          <option key={key} value={key}>
            {TEMPLATE_LABELS[key]}
          </option>
        ))}
      </select>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nombre del cliente"
        className="rounded-md border border-gray-300 px-3 py-2 text-sm"
      />
      {templateKey === "quote_followup" ? (
        <input
          value={quoteDescription}
          onChange={(e) => setQuoteDescription(e.target.value)}
          placeholder="Descripción de la cotización (ej. vino abocado caja 15L)"
          className="rounded-md border border-gray-300 px-3 py-2 text-sm"
        />
      ) : (
        <div className="flex items-center gap-2">
          <input
            type="file"
            accept="image/*"
            onChange={handleFileSelected}
            className="hidden"
            id={`guide-photo-${conversationId}`}
          />
          <label
            htmlFor={`guide-photo-${conversationId}`}
            className="cursor-pointer rounded-md border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"
          >
            {uploading ? "Subiendo..." : photo ? "Cambiar foto" : "Subir foto de la guía"}
          </label>
          {photo && <span className="truncate text-sm text-gray-500">📎 {photo.name}</span>}
        </div>
      )}
      <button
        onClick={handleSend}
        disabled={sending || uploading}
        className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
      >
        {sending ? "Enviando..." : "Enviar plantilla"}
      </button>
    </div>
  );
}
