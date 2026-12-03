"use client";

import { useState } from "react";

/**
 * Colonnes par jour, une seule série (le titre la nomme : pas de légende).
 * Colonnes fines arrondies côté valeur, grille discrète, infobulle au survol
 * ou au focus clavier, et tableau équivalent pour les lecteurs d'écran.
 */
export function DayChart({ title, points, unit }: { title: string; points: { day: string; value: number }[]; unit: { one: string; many: string } }) {
  const format = (v: number) => `${new Intl.NumberFormat("fr-FR").format(v)} ${v > 1 ? unit.many : unit.one}`;
  const [active, setActive] = useState<number | null>(null);
  const width = 640;
  const height = 180;
  const pad = { top: 12, right: 8, bottom: 22, left: 44 };
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const band = plotW / Math.max(1, points.length);
  const barW = Math.max(2, Math.min(24, band - 2));
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const dayLabel = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
  const labelEvery = Math.ceil(points.length / 6);

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-sm font-semibold">{title}</figcaption>
      <div className="relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label={title} onMouseLeave={() => setActive(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={1} />
              <text x={pad.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" className="fill-muted text-[11px]">
                {compact(t)}
              </text>
            </g>
          ))}
          {points.map((p, i) => {
            const x = pad.left + i * band + (band - barW) / 2;
            const h = Math.max(0, y(0) - y(p.value));
            const r = Math.min(4, barW / 2, h);
            return (
              <g key={p.day}>
                {h > 0 && (
                  <path
                    d={`M${x},${y(0)} V${y(0) - h + r} Q${x},${y(0) - h} ${x + r},${y(0) - h} H${x + barW - r} Q${x + barW},${y(0) - h} ${x + barW},${y(0) - h + r} V${y(0)} Z`}
                    fill="var(--color-indigo)"
                    opacity={active === null || active === i ? 1 : 0.45}
                  />
                )}
                {i % labelEvery === 0 && (
                  <text x={pad.left + i * band + band / 2} y={height - 6} textAnchor="middle" className="fill-muted text-[11px]">
                    {dayLabel(p.day)}
                  </text>
                )}
                {/* Zone de survol plus grande que la colonne. */}
                <rect
                  x={pad.left + i * band}
                  y={pad.top}
                  width={band}
                  height={plotH}
                  fill="transparent"
                  tabIndex={0}
                  aria-label={`${dayLabel(p.day)} : ${format(p.value)}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                />
              </g>
            );
          })}
        </svg>
        {active !== null && points[active] && (
          <div
            className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs shadow-md"
            style={{ left: `${((pad.left + active * band + band / 2) / width) * 100}%` }}
          >
            <span className="text-muted">{dayLabel(points[active].day)}</span> · <strong>{format(points[active].value)}</strong>
          </div>
        )}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted">Voir les valeurs en tableau</summary>
        <table className="mt-2 w-full max-w-sm text-left">
          <thead>
            <tr>
              <th className="py-1 font-semibold">Jour</th>
              <th className="py-1 text-right font-semibold">{title}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.day} className="border-t border-line">
                <td className="py-1">{dayLabel(p.day)}</td>
                <td className="py-1 text-right">{format(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function niceStep(max: number): number {
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}

function compact(v: number): string {
  if (v >= 1_000_000) return `${+(v / 1_000_000).toFixed(1)} M`;
  if (v >= 10_000) return `${+(v / 1000).toFixed(0)} k`;
  return new Intl.NumberFormat("fr-FR").format(v);
}
