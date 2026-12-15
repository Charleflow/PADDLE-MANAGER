import Link from "next/link";
import { cn } from "@/lib/utils";
import { agendaHref, dayNumber, monthGrid, sameMonth } from "./calendar";
import { occupancy } from "./grid";
import type { AgendaDay } from "./queries";

const HEADERS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

/** Mes: cada día con su ocupación (turnos reservados sobre disponibles). */
export function MonthView({ days, date, today }: { days: AgendaDay[]; date: string; today: string }) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  return (
    <div className="grid gap-2">
      <div className="text-muted-foreground grid grid-cols-7 gap-1 text-center text-xs font-medium">
        {HEADERS.map((h) => (
          <div key={h}>{h}</div>
        ))}
      </div>
      {monthGrid(date).map((week) => (
        <div key={week[0]} className="grid grid-cols-7 gap-1">
          {week.map((d) => {
            const day = byDate.get(d);
            const o = day ? occupancy(day.cells) : null;
            const pending = day?.cells.flat().reduce((n, c) => n + c.requests.length, 0) ?? 0;
            const pct = o ? Math.round(o.ratio * 100) : 0;
            return (
              <Link
                key={d}
                href={agendaHref("dia", d)}
                className={cn(
                  "bg-card hover:border-primary/40 flex min-h-20 flex-col gap-1 rounded-lg border p-1.5 text-left sm:min-h-24 sm:p-2",
                  !sameMonth(d, date) && "opacity-40",
                  d === today && "ring-primary ring-2",
                )}
              >
                <span className="text-sm font-medium tabular-nums">{dayNumber(d)}</span>
                {o && (
                  <>
                    <span className="text-muted-foreground hidden text-xs tabular-nums sm:block">
                      {o.reserved}/{o.total - o.blocked} reservados
                    </span>
                    <span className="sm:hidden text-[10px] tabular-nums text-muted-foreground">{pct}%</span>
                    <span className="bg-muted mt-auto h-1.5 w-full overflow-hidden rounded-full" aria-label={`Ocupación ${pct}%`}>
                      <span className="bg-primary block h-full" style={{ width: `${pct}%` }} />
                    </span>
                    {pending > 0 && (
                      <span className="hidden text-[11px] font-medium text-amber-700 sm:block dark:text-amber-300">
                        {pending} {pending === 1 ? "solicitud" : "solicitudes"}
                      </span>
                    )}
                  </>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}
