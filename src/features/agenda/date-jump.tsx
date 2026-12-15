"use client";

import { useRouter } from "next/navigation";
import { CalendarSearch } from "lucide-react";
import { agendaHref, isISODate, type AgendaView } from "./calendar";

/** Selector de fecha para saltar a cualquier día. */
export function DateJump({ view, date }: { view: AgendaView; date: string }) {
  const router = useRouter();
  return (
    <label className="border-input bg-card relative flex h-9 items-center gap-2 rounded-md border px-2 text-sm">
      <CalendarSearch className="text-muted-foreground size-4" />
      <span className="sr-only">Ir a la fecha</span>
      <input
        type="date"
        value={date}
        onChange={(e) => isISODate(e.target.value) && router.push(agendaHref(view, e.target.value))}
        className="bg-transparent tabular-nums outline-none"
      />
    </label>
  );
}
