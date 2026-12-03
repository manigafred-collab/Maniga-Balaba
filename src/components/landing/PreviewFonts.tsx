"use client";

import { useEffect } from "react";

/**
 * Charge les polices des aperçus de sites une fois la page affichée : elles
 * n'empêchent jamais le premier affichage (les titres de la page ont leurs
 * propres polices, servies par le site).
 */
export function PreviewFonts({ href }: { href: string }) {
  useEffect(() => {
    // Économiseur de données : les aperçus gardent les polices du système.
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData || document.querySelector("link[data-preview-fonts]")) return;
    const add = () => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      link.dataset.previewFonts = "";
      document.head.appendChild(link);
    };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (idle) idle(add, { timeout: 1500 });
    else setTimeout(add, 300);
  }, [href]);
  return null;
}
