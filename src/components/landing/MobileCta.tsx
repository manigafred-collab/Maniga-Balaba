"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Barre d'action fixe sur téléphone : visible quand aucun champ de description
 * n'est à l'écran, elle ramène au champ du héros.
 */
export function MobileCta() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const targets = ["prompt", "prompt-final"].map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el));
    if (targets.length === 0) return;
    const seen = new Map<Element, boolean>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target, e.isIntersecting);
      const anyVisible = Array.from(seen.values()).some(Boolean);
      setShow(!anyVisible && window.scrollY > 300);
    });
    for (const el of targets) io.observe(el);
    return () => io.disconnect();
  }, []);

  function go() {
    const field = document.getElementById("prompt");
    if (!field) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    field.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    window.setTimeout(() => field.focus({ preventScroll: true }), reduced ? 0 : 450);
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-fg/10 bg-surface/90 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur transition duration-300 sm:hidden"
      style={{ transform: show ? "none" : "translateY(110%)", visibility: show ? "visible" : "hidden" }}
    >
      <button
        type="button"
        onClick={go}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-aurora to-[#5b21b6] font-semibold text-white shadow-[0_10px_30px_-10px_rgba(124,58,237,0.9)]"
      >
        Créer mon site gratuitement
        <ArrowRight aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
