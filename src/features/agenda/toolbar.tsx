import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { agendaHref, shift, viewTitle, type AgendaView } from "./calendar";
import { DateJump } from "./date-jump";

const VIEWS: { id: AgendaView; label: string }[] = [
  { id: "dia", label: "Día" },
  { id: "semana", label: "Semana" },
  { id: "mes", label: "Mes" },
];

export function AgendaToolbar({ view, date, today }: { view: AgendaView; date: string; today: string }) {
  return (
    <div className="mb-5 grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Vista" className="bg-muted inline-flex rounded-lg p-1">
          {VIEWS.map((v) => (
            <Link
              key={v.id}
              href={agendaHref(v.id, date)}
              aria-current={view === v.id ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium",
                view === v.id ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {v.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="icon" aria-label="Anterior">
            <Link href={agendaHref(view, shift(view, date, -1))}>
              <ChevronLeft />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="h-9">
            <Link href={agendaHref(view, today)}>Hoy</Link>
          </Button>
          <Button asChild variant="outline" size="icon" aria-label="Siguiente">
            <Link href={agendaHref(view, shift(view, date, 1))}>
              <ChevronRight />
            </Link>
          </Button>
          <div className="hidden sm:block">
            <DateJump view={view} date={date} />
          </div>
        </div>
      </div>
      <h2 className="text-lg font-semibold first-letter:uppercase">{viewTitle(view, date)}</h2>
    </div>
  );
}
