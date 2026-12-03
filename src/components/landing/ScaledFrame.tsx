"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Affiche un rendu de site (1280 px de large) réduit à la largeur disponible. */
export function ScaledFrame({ children, ratio = 0.62, initialScale = 0.4, className = "" }: { children: ReactNode; ratio?: number; initialScale?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(initialScale);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / 1280);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={box} aria-hidden="true" inert className={`relative w-full overflow-hidden bg-white ${className}`} style={{ aspectRatio: `1 / ${ratio}` }}>
      <div className="pointer-events-none absolute left-0 top-0 origin-top-left" style={{ width: 1280, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}
