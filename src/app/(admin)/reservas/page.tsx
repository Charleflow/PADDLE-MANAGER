import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarX, ChevronLeft, ChevronRight, Lock, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { BOOKING_TABS, PAGE_SIZE, listActiveCourts, listBookings, type BookingTab } from "@/features/bookings/queries";
import { BOOKING_STATUS } from "@/features/customers/labels";
import { getCurrentUser } from "@/lib/auth";
import { formatDayShort, formatTime } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { can } from "@/lib/roles";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Reservas" };

const TAB_LABEL: Record<BookingTab, string> = {
  proximas: "Próximas",
  pasadas: "Pasadas",
  canceladas: "Canceladas",
  bloqueos: "Bloqueos",
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export default function Page({ searchParams }: PageProps<"/reservas">) {
  return (
    <>
      <PageHeader title="Reservas" description="Confirmadas, jugadas, canceladas y bloqueos" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Bookings searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Bookings({ searchParams }: Pick<PageProps<"/reservas">, "searchParams">) {
  const params = await searchParams;
  const tab = (BOOKING_TABS as readonly string[]).includes(String(params.ver)) ? (params.ver as BookingTab) : "proximas";
  const courtId = typeof params.cancha === "string" && UUID.test(params.cancha) ? params.cancha : null;
  const date = typeof params.fecha === "string" && ISO_DATE.test(params.fecha) ? params.fecha : null;
  const page = Math.max(0, (Number.parseInt(String(params.pagina ?? "1"), 10) || 1) - 1);

  const [user, courts, { rows, total }] = await Promise.all([
    getCurrentUser(),
    listActiveCourts(),
    listBookings({ tab, courtId, date, page }),
  ]);
  const canManage = can(user.role, "manageBookings");
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (over: Record<string, string | null>) => {
    const q = new URLSearchParams();
    const merged = { ver: tab, cancha: courtId, fecha: date, ...over };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "ver" && v === "proximas")) q.set(k, v);
    const s = q.toString();
    return s ? `/reservas?${s}` : "/reservas";
  };

  return (
    <div className="grid gap-4 [&>*]:min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="bg-muted flex w-fit max-w-full overflow-x-auto rounded-lg p-1 text-sm" aria-label="Ver">
          {BOOKING_TABS.map((t) => (
            <Link
              key={t}
              href={href({ ver: t, pagina: null })}
              aria-current={t === tab ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 font-medium whitespace-nowrap",
                t === tab ? "bg-background shadow-xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {TAB_LABEL[t]}
            </Link>
          ))}
        </nav>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/reservas/bloquear">
                <Lock /> Bloquear horarios
              </Link>
            </Button>
            <Button asChild>
              <Link href="/reservas/nueva">
                <Plus /> Nueva reserva
              </Link>
            </Button>
          </div>
        )}
      </div>

      <form action="/reservas" className="flex flex-wrap items-end gap-2">
        {tab !== "proximas" && <input type="hidden" name="ver" value={tab} />}
        <label className="grid gap-1 text-sm">
          <span className="text-muted-foreground text-xs">Cancha</span>
          <NativeSelect name="cancha" defaultValue={courtId ?? ""} className="w-40">
            <option value="">Todas</option>
            {courts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-muted-foreground text-xs">Día</span>
          <Input type="date" name="fecha" defaultValue={date ?? ""} className="w-44" />
        </label>
        <Button type="submit" variant="outline">
          Filtrar
        </Button>
        {(courtId || date) && (
          <Button asChild variant="ghost">
            <Link href={href({ cancha: null, fecha: null, pagina: null })}>Limpiar</Link>
          </Button>
        )}
      </form>

      <p className="text-muted-foreground text-sm">
        {total} {total === 1 ? "resultado" : "resultados"}
      </p>

      {rows.length === 0 ? (
        <Card className="text-muted-foreground flex flex-col items-center gap-2 p-10 text-center text-sm">
          <CalendarX className="size-8" />
          No hay {TAB_LABEL[tab].toLowerCase()} con esos filtros.
        </Card>
      ) : (
        <Card className="gap-0 divide-y p-0">
          {rows.map((b) => {
            const start = new Date(b.starts_at);
            const st = BOOKING_STATUS[b.status];
            const due = b.status === "cancelled" ? 0 : (b.price_cents ?? 0) - b.paid_cents;
            return (
              <Link
                key={b.id}
                href={`/reservas/${b.id}`}
                className="hover:bg-muted/50 grid gap-1 px-4 py-3 text-sm sm:grid-cols-[12rem_minmax(0,1fr)_8rem_12rem] sm:items-center sm:gap-4"
              >
                <span className="font-medium">
                  <span className="inline-block first-letter:uppercase">{formatDayShort(start)}</span>{" "}
                  {formatTime(start)}
                </span>
                <span className="min-w-0 truncate">
                  {b.kind === "block" ? (
                    <span className="text-muted-foreground inline-flex items-center gap-1">
                      <Lock className="size-3.5" /> {b.block_reason ?? "Bloqueado"}
                    </span>
                  ) : (
                    b.customers?.full_name
                  )}
                  {b.cancel_reason && <span className="text-muted-foreground"> · {b.cancel_reason}</span>}
                </span>
                <span className="text-muted-foreground">{b.courts?.name}</span>
                <span className="flex flex-wrap items-center gap-2 sm:justify-end">
                  {b.kind === "reservation" && b.status !== "confirmed" && <Badge variant={st.variant}>{st.label}</Badge>}
                  {b.kind === "reservation" && b.price_cents != null && (
                    <span className="tabular-nums">
                      {due > 0 ? `Debe ${formatARS(due)}` : b.status === "cancelled" ? formatARS(b.price_cents) : "Pagada"}
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </Card>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="Páginas">
          {page > 0 ? (
            <Button asChild variant="outline" size="sm">
              <Link href={href({ pagina: String(page) })}>
                <ChevronLeft /> Anterior
              </Link>
            </Button>
          ) : (
            <span />
          )}
          <span className="text-muted-foreground">
            Página {page + 1} de {pages}
          </span>
          {page + 1 < pages ? (
            <Button asChild variant="outline" size="sm">
              <Link href={href({ pagina: String(page + 2) })}>
                Siguiente <ChevronRight />
              </Link>
            </Button>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
