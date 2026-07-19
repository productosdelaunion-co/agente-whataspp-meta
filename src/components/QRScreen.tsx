"use client";

import { useEffect, useState } from "react";

interface QRScreenProps {
  status: "disconnected" | "qr" | "connecting" | "connected";
  qrPng: string | null;
}

export default function QRScreen({ status, qrPng }: QRScreenProps) {
  const [disconnectedSince, setDisconnectedSince] = useState<number | null>(null);
  const [showTimeoutHint, setShowTimeoutHint] = useState(false);

  useEffect(() => {
    if (status === "disconnected" && !qrPng) {
      setDisconnectedSince((prev) => prev ?? Date.now());
    } else {
      setDisconnectedSince(null);
      setShowTimeoutHint(false);
    }
  }, [status, qrPng]);

  useEffect(() => {
    if (disconnectedSince === null) return;
    const timer = setTimeout(() => setShowTimeoutHint(true), 10000);
    return () => clearTimeout(timer);
  }, [disconnectedSince]);

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-6 bg-gray-50 px-4">
      <h1 className="text-2xl font-semibold text-gray-900">Conectar número de WhatsApp</h1>

      {qrPng ? (
        <>
          <img
            src={qrPng}
            alt="Código QR de WhatsApp"
            className="h-80 w-80 rounded-lg border border-gray-200 bg-white p-4 shadow-sm"
          />
          <div className="flex items-center gap-2 text-amber-600">
            <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
            <p className="text-sm font-medium">Esperando escaneo...</p>
          </div>
          <p className="max-w-sm text-center text-sm text-gray-500">
            Abrí WhatsApp en tu teléfono → Dispositivos vinculados → Vincular un
            dispositivo, y escaneá este código.
          </p>
        </>
      ) : status === "connecting" ? (
        <div className="flex items-center gap-2 text-blue-600">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="text-sm font-medium">Conectando...</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-gray-400 border-t-transparent" />
          <p className="text-sm text-gray-500">Esperando al bot...</p>
          {showTimeoutHint && (
            <p className="max-w-sm text-center text-sm text-red-500">
              Esto está tardando más de lo normal. Verificá que el proceso del bot
              esté corriendo (
              <code className="rounded bg-gray-100 px-1">npm run start:bot</code>) y
              reinicialo si es necesario.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
