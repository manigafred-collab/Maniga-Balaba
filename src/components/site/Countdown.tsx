"use client";

import { useEffect, useState } from "react";

/** Compte à rebours jusqu'à une échéance réelle ; disparaît une fois la date passée. */
export function Countdown({ title, endsAt }: { title: string; endsAt: string }) {
  const end = new Date(endsAt).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (now === null || !Number.isFinite(end) || end <= now) return null;
  const left = Math.floor((end - now) / 1000);
  const parts = [
    { v: Math.floor(left / 86400), l: "j" },
    { v: Math.floor((left % 86400) / 3600), l: "h" },
    { v: Math.floor((left % 3600) / 60), l: "min" },
    { v: left % 60, l: "s" },
  ].filter((p, i) => i > 0 || p.v > 0);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius)] border border-[var(--s-line)] bg-[var(--c-surface)] px-4 py-3" role="timer" aria-live="off">
      {title && <span className="text-sm font-semibold">{title}</span>}
      <span className="flex gap-2 font-semibold tabular-nums">
        {parts.map((p) => (
          <span key={p.l} className="rounded-[calc(var(--radius)*0.6)] bg-[var(--c-primary)] px-2 py-1 text-[var(--c-on-primary)]">
            {String(p.v).padStart(2, "0")}
            <span className="ml-0.5 text-xs font-normal opacity-80">{p.l}</span>
          </span>
        ))}
      </span>
    </div>
  );
}
