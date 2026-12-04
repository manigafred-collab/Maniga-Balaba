"use client";

import { useEffect } from "react";

/** Ajoute une feuille de polices Google pour les aperçus (une seule fois par adresse). */
export function addPreviewFonts(href: string) {
  // Économiseur de données : les aperçus gardent les polices du système.
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;
  const links = Array.from(document.querySelectorAll<HTMLLinkElement>("link[data-preview-fonts]"));
  if (links.some((l) => l.href === href)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.dataset.previewFonts = "";
  document.head.appendChild(link);
}

/**
 * Charge les polices des aperçus de sites une fois la page affichée : elles
 * n'empêchent jamais le premier affichage (les titres de la page ont leurs
 * propres polices, servies par le site).
 */
export function PreviewFonts({ href }: { href: string }) {
  useEffect(() => {
    const add = () => addPreviewFonts(href);
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (idle) idle(add, { timeout: 1500 });
    else setTimeout(add, 300);
  }, [href]);
  return null;
}
