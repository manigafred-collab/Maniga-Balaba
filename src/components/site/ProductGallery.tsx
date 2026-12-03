"use client";

import { useState } from "react";

export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [current, setCurrent] = useState(0);
  if (!images.length) return <div className="flex aspect-square items-center justify-center rounded-[var(--radius)] bg-[var(--c-surface)] text-[var(--s-muted)]">{name}</div>;
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-[var(--radius)] bg-[var(--c-surface)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[current]} alt={current === 0 ? name : `${name}, photo ${current + 1}`} className="aspect-square w-full object-cover" fetchPriority="high" />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              aria-label={`Photo ${i + 1}`}
              aria-pressed={i === current}
              onClick={() => setCurrent(i)}
              className={`size-16 shrink-0 overflow-hidden rounded-[calc(var(--radius)*0.6)] border-2 ${i === current ? "border-[var(--c-primary)]" : "border-transparent opacity-75"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="size-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
