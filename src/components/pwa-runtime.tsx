"use client";

import { useEffect, useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

function subscribeToNetworkStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);

  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOfflineSnapshot() {
  return !navigator.onLine;
}

function getServerSnapshot() {
  return false;
}

export function PwaRuntime() {
  const offline = useSyncExternalStore(
    subscribeToNetworkStatus,
    getOfflineSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  if (!offline) return null;

  return (
    <div className="no-print fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-md items-center gap-2 rounded-md border border-amber-soft/40 bg-[#3b2c10] px-3 py-2 text-[11px] font-medium text-[#fdf3e2] shadow-lg">
      <WifiOff className="size-3.5 shrink-0" aria-hidden />
      You are offline. Public pages may be available from this device; field reports are saved locally until you sync.
    </div>
  );
}