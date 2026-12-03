"use client";

import { Bell, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/components/studio/api";
import { Button } from "@/components/ui";

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

function base64ToBytes(value: string): Uint8Array {
  const pad = "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob((value + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Active les notifications de commandes sur cet appareil (téléphone ou ordinateur). */
export function PushToggle({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState(ios && !standalone ? "ios-install" : "unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      setState(subscription ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  async function enable() {
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const { publicKey } = await api<{ publicKey: string }>("/api/push");
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey) as BufferSource });
      await api("/api/push", { body: subscription.toJSON() });
      setState("on");
      await api("/api/push/test", { method: "POST" }).catch(() => {});
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await api("/api/push", { method: "DELETE", body: { endpoint: subscription.endpoint } }).catch(() => {});
        await subscription.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  const hint =
    state === "ios-install"
      ? "Sur iPhone : ajoutez d'abord l'espace client à l'écran d'accueil (Partager → Sur l'écran d'accueil), puis ouvrez-le depuis l'icône."
      : state === "denied"
        ? "Les notifications sont bloquées pour ce site dans les réglages du navigateur."
        : state === "unsupported"
          ? "Ce navigateur ne permet pas les notifications."
          : null;

  return (
    <div className={compact ? "flex flex-col gap-1 px-2" : "flex flex-col gap-2"}>
      {state === "on" ? (
        <Button type="button" size="sm" variant="ghost" className="justify-start" disabled={busy} onClick={() => void disable()}>
          <Bell aria-hidden="true" /> Notifications activées
        </Button>
      ) : state === "off" ? (
        <Button type="button" size="sm" variant="secondary" className="justify-start" disabled={busy} onClick={() => void enable()}>
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Bell aria-hidden="true" />} Être prévenu des commandes
        </Button>
      ) : null}
      {hint && <p className="text-xs text-muted">{hint}</p>}
      {message && <p className="text-xs text-danger">{message}</p>}
    </div>
  );
}
