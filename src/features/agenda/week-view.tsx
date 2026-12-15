import Link from "next/link";
import { formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { agendaHref, dayNumber, SHORT_DAYS, weekday } from "./calendar";
import type { AgendaCourt } from "./grid";
import type { AgendaDay } from "./queries";

const DOT: Record<string, string> = {
  reserved: "bg-primary border-primary",
  blocked: "bg-muted-foreground/40 border-muted-foreground/40",
  free: "bg-card border-primary/50",
  past: "bg-muted border-border",
};

/** Semana: turnos en filas, días en columnas; cada casillero muestra un punto por cancha. */
export function WeekView({ days, courts, today }: { days: AgendaDay[]; courts: AgendaCourt[]; today: string }) {
  const rows = days[0]?.slots.length ?? 0;
  return (
    <div className="grid gap-3">
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[44rem] border-collapse text-sm">
          <thead>
            <tr className="bg-muted/50">
              <th className="text-muted-foreground w-20 px-2 py-2 text-left text-xs font-medium">Turno</th>
              {days.map((d) => (
                <th key={d.date} className="px-1 py-2 text-center font-medium">
                  <Link
                    href={agendaHref("dia", d.date)}
                    className={cn(
                      "inline-flex flex-col items-center rounded-md px-2 py-1 hover:bg-accent",
                      d.date === today && "bg-primary text-primary-foreground hover:bg-primary/90",
                    )}
                  >
                    <span className="text-xs">{SHORT_DAYS[weekday(d.date)]}</span>
                    <span className="text-base tabular-nums">{dayNumber(d.date)}</span>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {Array.from({ length: rows }, (_, i) => (
              <tr key={i}>
                <td className="text-muted-foreground px-2 py-2 text-xs tabular-nums">
                  {days[0] && formatTime(new Date(days[0].slots[i].start))}
                </td>
                {days.map((d) => {
                  const cells = d.cells[i] ?? [];
                  const pending = cells.some((c) => c.requests.length > 0);
                  return (
                    <td key={d.date} className="px-1 py-1 text-center">
                      <Link
                        href={agendaHref("dia", d.date)}
                        className="hover:bg-accent/60 flex items-center justify-center gap-1 rounded-md py-2"
                        aria-label={cells
                          .map((c, j) => `${courts[j]?.name}: ${labelOf(c.state)}`)
                          .join(", ")}
                      >
                        {cells.map((c) => (
                          <span key={c.courtId} className={cn("size-3 rounded-full border", DOT[c.state])} />
                        ))}
                        {pending && <span className="ml-0.5 size-1.5 self-start rounded-full bg-amber-500" />}
                      </Link>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Legend courts={courts} />
    </div>
  );
}

function labelOf(state: string) {
  return state === "reserved" ? "reservado" : state === "blocked" ? "bloqueado" : state === "free" ? "libre" : "pasado";
}

export function Legend({ courts }: { courts: AgendaCourt[] }) {
  return (
    <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      <span>Un punto por cancha ({courts.map((c) => c.name).join(", ")}):</span>
      <span className="flex items-center gap-1.5"><span className={cn("size-3 rounded-full border", DOT.reserved)} /> reservado</span>
      <span className="flex items-center gap-1.5"><span className={cn("size-3 rounded-full border", DOT.free)} /> libre</span>
      <span className="flex items-center gap-1.5"><span className={cn("size-3 rounded-full border", DOT.blocked)} /> bloqueado</span>
      <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-amber-500" /> con solicitudes</span>
    </div>
  );
}
