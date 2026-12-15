"use client";

import { useState } from "react";

export type Column = { key: string; label: string; tick?: string; value: number; display: string };

/** Escala "linda" para el eje: 0, 25, 50… o 0, 10.000, 20.000… */
function niceMax(max: number) {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => max / s <= 4) ?? 10 * pow;
  return Math.ceil(max / step) * step;
}

/**
 * Columnas de una sola serie con eje, grilla tenue y tooltip al pasar o
 * enfocar cada columna. `fixedMax` sirve para porcentajes (100).
 */
/** "$ 30 mil", "$ 1,2 M": armado a mano para que servidor y navegador escriban lo mismo. */
function compactARS(cents: number) {
  const pesos = cents / 100;
  const round = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
  if (pesos >= 1_000_000) return `$ ${round(pesos / 1_000_000)} M`;
  if (pesos >= 1_000) return `$ ${round(pesos / 1_000)} mil`;
  return `$ ${round(pesos)}`;
}

export function ColumnChart({
  data,
  fixedMax,
  unit,
  ariaLabel,
}: {
  data: Column[];
  fixedMax?: number;
  /** Cómo escribir el eje: porcentaje o pesos (los valores de dinero van en centavos). */
  unit: "percent" | "money";
  ariaLabel: string;
}) {
  const formatTick = (v: number) => (unit === "percent" ? `${v} %` : v === 0 ? "0" : compactARS(v));
  const [active, setActive] = useState<number | null>(null);
  const H = 180;
  const max = fixedMax ?? niceMax(Math.max(...data.map((d) => d.value), 0));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const n = data.length;
  const band = 100 / Math.max(n, 1);
  const labelEvery = n > 16 ? Math.ceil(n / 10) : 1;

  return (
    <div className="grid gap-2">
      <div className="relative flex gap-2" style={{ height: H + 24 }}>
        <div className="text-muted-foreground relative w-14 shrink-0 text-right text-[11px] tabular-nums" aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: H - (t / max) * H }}>
              {formatTick(t)}
            </span>
          ))}
        </div>
        <div className="relative flex-1" role="img" aria-label={ariaLabel} onMouseLeave={() => setActive(null)}>
          {ticks.map((t) => (
            <div key={t} className="bg-border absolute inset-x-0 h-px" style={{ top: H - (t / max) * H }} aria-hidden />
          ))}
          {data.map((d, i) => {
            const h = max ? (d.value / max) * H : 0;
            return (
              <button
                key={d.key}
                type="button"
                className="group absolute top-0 flex cursor-default justify-center outline-none"
                style={{ left: `${i * band}%`, width: `${band}%`, height: H }}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                aria-label={`${d.label}: ${d.display}`}
              >
                <span
                  className={`bg-primary absolute bottom-0 rounded-t-[4px] transition-opacity ${active !== null && active !== i ? "opacity-50" : ""}`}
                  style={{ height: Math.max(h, d.value > 0 ? 2 : 0), width: "min(24px, 70%)" }}
                />
              </button>
            );
          })}
          <div className="text-muted-foreground absolute inset-x-0 text-[11px]" style={{ top: H + 6 }} aria-hidden>
            {data.map((d, i) =>
              i % labelEvery === 0 ? (
                <span key={d.key} className="absolute -translate-x-1/2 tabular-nums" style={{ left: `${(i + 0.5) * band}%` }}>
                  {d.tick ?? d.label}
                </span>
              ) : null,
            )}
          </div>
          {active !== null && data[active] && (
            <div
              className="bg-popover text-popover-foreground pointer-events-none absolute z-10 -translate-x-1/2 rounded-md border px-2.5 py-1.5 text-xs whitespace-nowrap shadow-md"
              style={{
                left: `clamp(3rem, ${(active + 0.5) * band}%, calc(100% - 3rem))`,
                top: Math.max(0, H - (data[active].value / max) * H - 44),
              }}
            >
              <p className="text-muted-foreground first-letter:uppercase">{data[active].label}</p>
              <p className="font-semibold tabular-nums">{data[active].display}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
