"use client";

import Link from "next/link";
import { useRef, type ReactNode } from "react";

/** Bouton « magnétique » : suit légèrement le pointeur (souris uniquement, mouvements réduits respectés). */
export function MagneticLink({ href, children, className = "", id }: { href: string; children: ReactNode; className?: string; id?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current!;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left - r.width / 2) * 0.25;
    const y = (e.clientY - r.top - r.height / 2) * 0.35;
    el.style.transform = `translate(${x}px, ${y}px)`;
  };
  const leave = () => {
    if (ref.current) ref.current.style.transform = "";
  };
  return (
    <Link ref={ref} id={id} href={href} onPointerMove={move} onPointerLeave={leave} className={`inline-flex items-center justify-center gap-2 transition-transform duration-200 ease-out ${className}`}>
      {children}
    </Link>
  );
}
