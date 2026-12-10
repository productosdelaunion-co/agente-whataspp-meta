"use client";

import { useEffect, useState } from "react";

interface DashboardHeaderProps {
  phone: string | null;
  onDisconnected: () => void;
}

type PushStatus = "unsupported" | "default" | "denied" | "subscribed" | "loading";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

export default function DashboardHeader({ phone, onDisconnected }: DashboardHeaderProps) {
  const [loading, setLoading] = useState(false);
  const [pushStatus, setPushStatus] = useState<PushStatus>("default");

  useEffect(() => {
    async function checkStatus() {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setPushStatus("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setPushStatus("denied");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const existing = await reg.pushManager.getSubscription();
        setPushStatus(existing ? "subscribed" : "default");
      } catch {
        setPushStatus("default");
      }
    }
    checkStatus();
  }, []);

  async function handleEnableNotifications() {
    setPushStatus("loading");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushStatus(permission === "denied" ? "denied" : "default");
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js");
      const keyRes = await fetch("/api/push/vapid-public-key");
      const keyData = await keyRes.json();
      if (!keyRes.ok || !keyData?.key) {
        setPushStatus("default");
        return;
      }

      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.key) as BufferSource,
      });

      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });

      setPushStatus("subscribed");
    } catch {
      setPushStatus("default");
    }
  }

  async function handleDisableNotifications() {
    setPushStatus("loading");
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        });
        await existing.unsubscribe();
      }
      setPushStatus("default");
    } catch {
      setPushStatus("subscribed");
    }
  }

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    window.location.href = "/login";
  }

  async function handleDisconnect() {
    const confirmed = window.confirm(
      "¿Desconectar el número de WhatsApp? Vas a tener que escanear el QR de nuevo."
    );
    if (!confirmed) return;

    setLoading(true);
    try {
      const res = await fetch("/api/connection/disconnect", { method: "POST" });
      if (res.ok) {
        onDisconnected();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <header className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-3">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        <h1 className="font-semibold text-gray-900">Agente WhatsApp</h1>
        {phone && <span className="text-sm text-gray-400">· {phone}</span>}
      </div>
      <div className="flex items-center gap-2">
        {pushStatus === "subscribed" && (
          <button
            onClick={handleDisableNotifications}
            title="Desactivar notificaciones"
            className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-100"
          >
            🔔 Notificaciones activas
          </button>
        )}
        {pushStatus === "default" && (
          <button
            onClick={handleEnableNotifications}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            🔔 Activar notificaciones
          </button>
        )}
        {pushStatus === "loading" && (
          <span className="text-sm text-gray-400">Configurando notificaciones...</span>
        )}
        {pushStatus === "denied" && (
          <span
            title="Las notificaciones están bloqueadas en este navegador. Habilitalas en la configuración del sitio."
            className="text-sm text-gray-400"
          >
            🔕 Notificaciones bloqueadas
          </span>
        )}
        <a
          href="/catalogo"
          className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Catálogo
        </a>
        <button
          onClick={handleDisconnect}
          disabled={loading}
          className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Desconectar
        </button>
        <button
          onClick={handleLogout}
          className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Cerrar sesión
        </button>
      </div>
    </header>
  );
}
