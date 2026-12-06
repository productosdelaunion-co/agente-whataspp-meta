"use client";

import { useCallback, useEffect, useState } from "react";

interface Attachment {
  id: number;
  conversation_id: number;
  media_content_type: string;
  kind: "voucher" | "shipping_guide" | "unknown";
  extracted_amount: number | null;
  extracted_reference: string | null;
  extracted_date: string | null;
  explanation: string | null;
  review_status: "pending" | "confirmed" | "rejected";
  created_at: number;
}

interface AttachmentsPanelProps {
  conversationId: number;
  onReviewed?: () => void;
}

const KIND_LABEL: Record<Attachment["kind"], string> = {
  voucher: "Comprobante de pago",
  shipping_guide: "Guía de envío",
  unknown: "Sin identificar",
};

export default function AttachmentsPanel({ conversationId, onReviewed }: AttachmentsPanelProps) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  const [references, setReferences] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/attachments/by-conversation/${conversationId}`);
      const data = await res.json();
      setAttachments(data.attachments ?? []);
    } catch {
      // noop
    }
  }, [conversationId]);

  useEffect(() => {
    load();
  }, [load]);

  if (attachments.length === 0) return null;

  async function handleConfirm(a: Attachment) {
    setBusyId(a.id);
    try {
      const amountText = amounts[a.id];
      const referenceText = references[a.id];
      const res = await fetch(`/api/attachments/${a.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          amount: amountText !== undefined && amountText !== "" ? Number(amountText) : undefined,
          reference: referenceText !== undefined && referenceText !== "" ? referenceText : undefined,
        }),
      });
      if (res.ok) {
        await load();
        onReviewed?.();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(a: Attachment) {
    setBusyId(a.id);
    try {
      const res = await fetch(`/api/attachments/${a.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject" }),
      });
      if (res.ok) {
        await load();
        onReviewed?.();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="border-b border-gray-200 p-4">
      <h3 className="mb-2 text-sm font-semibold text-gray-900">Comprobantes y guías</h3>
      <div className="flex flex-col gap-3">
        {attachments.map((a) => (
          <div key={a.id} className="rounded-md border border-gray-200 bg-gray-50 p-3">
            <img
              src={`/api/media/${a.id}`}
              alt={KIND_LABEL[a.kind]}
              className="mb-2 max-h-40 w-full rounded-md border border-gray-200 object-contain"
            />
            <p className="mb-1 text-xs font-semibold text-gray-700">{KIND_LABEL[a.kind]}</p>
            {a.explanation && <p className="mb-2 text-xs text-gray-500">{a.explanation}</p>}

            {a.kind === "voucher" && (
              <input
                value={amounts[a.id] ?? (a.extracted_amount != null ? String(a.extracted_amount) : "")}
                onChange={(e) => setAmounts((prev) => ({ ...prev, [a.id]: e.target.value }))}
                type="number"
                placeholder="Monto"
                disabled={a.review_status !== "pending"}
                className="mb-2 w-full rounded-md border border-gray-300 px-2 py-1 text-sm disabled:opacity-50"
              />
            )}
            {a.kind === "shipping_guide" && (
              <input
                value={references[a.id] ?? a.extracted_reference ?? ""}
                onChange={(e) => setReferences((prev) => ({ ...prev, [a.id]: e.target.value }))}
                placeholder="Número de guía"
                disabled={a.review_status !== "pending"}
                className="mb-2 w-full rounded-md border border-gray-300 px-2 py-1 text-sm disabled:opacity-50"
              />
            )}

            {a.review_status === "pending" ? (
              <div className="flex gap-2">
                <button
                  onClick={() => handleConfirm(a)}
                  disabled={busyId === a.id}
                  className="flex-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  Confirmar
                </button>
                <button
                  onClick={() => handleReject(a)}
                  disabled={busyId === a.id}
                  className="flex-1 rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Rechazar
                </button>
              </div>
            ) : (
              <p
                className={`text-xs font-semibold ${
                  a.review_status === "confirmed" ? "text-emerald-600" : "text-red-500"
                }`}
              >
                {a.review_status === "confirmed" ? "Confirmado" : "Rechazado"}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
