"use client";

import { useState } from "react";
import { Inbox, Lock } from "lucide-react";
import { formatTime } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { AgendaCell, AgendaCourt } from "./grid";
import type { AgendaDay } from "./queries";
import { SlotSheet } from "./slot-sheet";

function shortARS(cents: number) {
  return formatARS(cents).replace(/,00$/, "");
}

function CellCard({ cell, onOpen, compact = false }: { cell: AgendaCell; onOpen: () => void; compact?: boolean }) {
  const b = cell.bookings[0];
  const base =
    "group relative flex h-full w-full flex-col items-start justify-center gap-0.5 rounded-lg border px-3 py-2 text-left text-sm transition-colors focus-visible:ring-ring/50 focus-visible:ring-[3px] outline-none";
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        base,
        compact ? "min-h-14" : "min-h-16",
        cell.state === "reserved" && "border-primary/30 bg-primary/10 hover:bg-primary/15",
        cell.state === "blocked" &&
          "bg-muted text-muted-foreground border-dashed bg-[repeating-linear-gradient(135deg,transparent,transparent_6px,var(--color-border)_6px,var(--color-border)_7px)]",
        cell.state === "free" && "bg-card hover:border-primary/40 hover:bg-accent/40 border-dashed",
        cell.state === "past" && "bg-muted/40 text-muted-foreground/70 border-transparent",
      )}
    >
      {cell.state === "reserved" && b && (
        <>
          <span className="w-full truncate font-medium">{b.customerName}</span>
          <span className="text-muted-foreground text-xs">
            {cell.continues ? "continúa" : b.priceCents !== null ? shortARS(b.priceCents) : "sin precio"}
          </span>
        </>
      )}
      {cell.state === "blocked" && (
        <span className="flex w-full items-center gap-1.5 truncate text-xs font-medium">
          <Lock className="size-3.5 shrink-0" />
          {b?.blockReason || "Bloqueado"}
        </span>
      )}
      {cell.state === "free" && (
        <>
          <span className="text-primary text-xs font-medium">Libre</span>
          {cell.priceCents !== null && <span className="text-muted-foreground text-xs">{shortARS(cell.priceCents)}</span>}
        </>
      )}
      {cell.state === "past" && <span className="text-xs">—</span>}
      {cell.requests.length > 0 && (
        <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
          <Inbox className="size-3" />
          {cell.requests.length}
        </span>
      )}
    </button>
  );
}

export function DayView({ day, courts, canManage }: { day: AgendaDay; courts: AgendaCourt[]; canManage: boolean }) {
  const [open, setOpen] = useState<AgendaCell | null>(null);
  const [courtTab, setCourtTab] = useState(0);
  const courtName = (id: string) => courts.find((c) => c.id === id)?.name ?? "";

  if (courts.length === 0) {
    return <p className="text-muted-foreground text-sm">No hay canchas en servicio.</p>;
  }

  return (
    <>
      {/* Computadora: canchas en columnas */}
      <div className="hidden overflow-x-auto md:block">
        <div
          className="grid min-w-[36rem] gap-2"
          style={{ gridTemplateColumns: `5.5rem repeat(${courts.length}, minmax(10rem, 1fr))` }}
        >
          <div />
          {courts.map((c) => (
            <div key={c.id} className="px-1 pb-1 text-sm font-semibold">
              {c.name}
            </div>
          ))}
          {day.slots.map((slot, i) => (
            <div key={slot.start} className="contents">
              <div className="text-muted-foreground pt-2 text-sm tabular-nums">
                {formatTime(new Date(slot.start))}
                <span className="block text-xs">{formatTime(new Date(slot.end))}</span>
              </div>
              {day.cells[i].map((cell) => (
                <CellCard key={cell.courtId} cell={cell} onOpen={() => setOpen(cell)} />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Celular: una cancha por pestaña */}
      <div className="md:hidden">
        <div role="tablist" aria-label="Canchas" className="bg-muted mb-3 grid gap-1 rounded-lg p-1" style={{ gridTemplateColumns: `repeat(${courts.length}, 1fr)` }}>
          {courts.map((c, i) => (
            <button
              key={c.id}
              role="tab"
              type="button"
              aria-selected={courtTab === i}
              onClick={() => setCourtTab(i)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium",
                courtTab === i ? "bg-card shadow-sm" : "text-muted-foreground",
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
        <ul className="grid gap-2">
          {day.slots.map((slot, i) => {
            const cell = day.cells[i][Math.min(courtTab, courts.length - 1)];
            return (
              <li key={`${courtTab}-${slot.start}`} className="grid grid-cols-[4.5rem_1fr] items-stretch gap-2">
                <span className="text-muted-foreground pt-2 text-sm tabular-nums">
                  {formatTime(new Date(slot.start))}
                  <span className="block text-xs">{formatTime(new Date(slot.end))}</span>
                </span>
                <CellCard cell={cell} onOpen={() => setOpen(cell)} compact />
              </li>
            );
          })}
        </ul>
      </div>

      <SlotSheet
        cell={open}
        courtName={open ? courtName(open.courtId) : ""}
        canManage={canManage}
        date={day.date}
        onClose={() => setOpen(null)}
      />
    </>
  );
}
