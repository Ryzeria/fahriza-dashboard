"use client";

import { useEffect } from "react";

/** Mendaftarkan service worker agar aplikasi dapat dipasang sebagai PWA. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Pendaftaran gagal tidak mengganggu aplikasi.
    });
  }, []);
  return null;
}
