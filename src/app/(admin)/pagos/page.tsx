import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Receipt } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { addDays } from "@/features/agenda/calendar";
import { BOOKING_STATUS, PAYMENT_METHOD, PAYMENT_TYPE } from "@/features/customers/labels";
import { getCashDay, getReceivables } from "@/features/payments/queries";
import { formatDayShort, formatLongDate, formatShortDate, formatTime, todayInBusinessTz } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Pagos" };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export default function Page({ searchParams }: PageProps<"/pagos">) {
  return (
    <>
      <PageHeader title="Pagos" description="Caja del día y lo que falta cobrar o devolver" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Payments searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Payments({ searchParams }: Pick<PageProps<"/pagos">, "searchParams">) {
  const params = await searchParams;
  const pending = params.ver === "pendientes";
  const today = todayInBusinessTz(new Date());
  const date = typeof params.fecha === "string" && ISO_DATE.test(params.fecha) ? params.fecha : today;

  return (
    <div className="grid gap-4 [&>*]:min-w-0">
      <nav className="bg-muted flex w-fit rounded-lg p-1 text-sm" aria-label="Ver">
        {[
          { href: "/pagos", label: "Caja del día", active: !pending },
          { href: "/pagos?ver=pendientes", label: "Por cobrar y devolver", active: pending },
        ].map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.active ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 font-medium whitespace-nowrap",
              t.active ? "bg-background shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {pending ? <Pending today={today} /> : <CashDay date={date} today={today} />}
    </div>
  );
}

async function CashDay({ date, today }: { date: string; today: string }) {
  const { payments, byMethod, totals } = await getCashDay(date);
  const day = new Date(`${date}T12:00:00-03:00`);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="icon" aria-label="Día anterior">
          <Link href={`/pagos?fecha=${addDays(date, -1)}`}>
            <ChevronLeft />
          </Link>
        </Button>
        <p className="min-w-48 text-center font-medium first-letter:uppercase">{formatLongDate(day)}</p>
        <Button asChild variant="outline" size="icon" aria-label="Día siguiente" className={cn(date >= today && "invisible")}>
          <Link href={`/pagos?fecha=${addDays(date, 1)}`}>
            <ChevronRight />
          </Link>
        </Button>
        {date !== today && (
          <Button asChild variant="ghost" size="sm">
            <Link href="/pagos">Hoy</Link>
          </Button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          { label: "Cobrado", value: totals.income },
          { label: "Devuelto", value: totals.refunds },
          { label: "Neto", value: totals.net },
        ].map((s) => (
          <Card key={s.label} className="min-w-0 gap-1 p-3 sm:p-4">
            <p className="text-muted-foreground text-xs">{s.label}</p>
            <p className="text-sm font-semibold tracking-tight tabular-nums sm:text-2xl">{formatARS(s.value)}</p>
          </Card>
        ))}
      </div>

      {byMethod.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Por medio de pago</CardTitle>
            <CardDescription>Para cerrar la caja: el efectivo tiene que coincidir con lo que hay en caja</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y border-t">
              {byMethod.map((m) => (
                <li key={m.method} className="flex items-center justify-between gap-3 px-6 py-3 text-sm">
                  <span className="font-medium">{PAYMENT_METHOD[m.method]}</span>
                  <span className="text-right tabular-nums">
                    {formatARS(m.net)}
                    {m.refunds > 0 && (
                      <span className="text-muted-foreground block text-xs">
                        {formatARS(m.income)} cobrado − {formatARS(m.refunds)} devuelto
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Movimientos</CardTitle>
          <CardDescription>{payments.length === 0 ? "No hubo pagos este día." : "Tocá uno para ver su reserva"}</CardDescription>
        </CardHeader>
        {payments.length > 0 && (
          <CardContent className="p-0">
            <ul className="divide-y border-t">
              {payments.map((p) => {
                const voided = Boolean(p.voided_at);
                const b = p.bookings;
                return (
                  <li key={p.id}>
                    <Link
                      href={`/reservas/${p.booking_id}`}
                      className="hover:bg-muted/50 grid gap-1 px-6 py-3 text-sm sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:items-center sm:gap-4"
                    >
                      <span className="text-muted-foreground tabular-nums">{formatTime(new Date(p.paid_at))}</span>
                      <span className={cn("min-w-0", voided && "text-muted-foreground line-through")}>
                        <span className="font-medium">{b?.customers?.full_name ?? "Cliente"}</span> ·{" "}
                        {PAYMENT_TYPE[p.type]} · {PAYMENT_METHOD[p.method]}
                        <span className="text-muted-foreground block truncate text-xs">
                          Turno {b && `${formatDayShort(new Date(b.starts_at))} ${formatTime(new Date(b.starts_at))}`}
                          {b?.courts?.name && ` · ${b.courts.name}`}
                          {p.profiles?.full_name && ` · cobró ${p.profiles.full_name}`}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 sm:justify-end">
                        {voided && <Badge variant="outline">Anulado</Badge>}
                        <span
                          className={cn(
                            "font-medium tabular-nums",
                            p.type === "refund" && "text-destructive",
                            voided && "line-through opacity-60",
                          )}
                        >
                          {p.type === "refund" ? "−" : ""}
                          {formatARS(p.amount_cents)}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        )}
      </Card>
    </div>
  );
}

async function Pending({ today }: { today: string }) {
  const { due, refunds } = await getReceivables(today);
  const totalDue = due.reduce((s, r) => s + (r.balance_cents ?? 0), 0);
  const totalRefunds = refunds.reduce((s, r) => s + -(r.balance_cents ?? 0), 0);

  const Row = ({ r, amount, label }: { r: (typeof due)[number]; amount: number; label?: string }) => {
    const start = new Date(r.starts_at!);
    const st = r.status ? BOOKING_STATUS[r.status] : null;
    return (
      <li>
        <Link
          href={`/reservas/${r.booking_id}`}
          className="hover:bg-muted/50 grid gap-1 px-6 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4"
        >
          <span className="min-w-0">
            <span className="font-medium">{r.customer ?? "Cliente"}</span>
            <span className="text-muted-foreground block text-xs">
              <span className="inline-block first-letter:uppercase">{formatDayShort(start)}</span> {formatTime(start)}
              {r.court && ` · ${r.court}`}
              {r.price_cents != null && ` · precio ${formatARS(r.price_cents)}, pagado ${formatARS(r.paid_cents ?? 0)}`}
            </span>
          </span>
          <span className="flex items-center gap-2 sm:justify-end">
            {st && r.status !== "confirmed" && r.status !== "cancelled" && <Badge variant={st.variant}>{st.label}</Badge>}
            <span className="font-semibold tabular-nums">
              {label}
              {formatARS(amount)}
            </span>
          </span>
        </Link>
      </li>
    );
  };

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Por cobrar · {formatARS(totalDue)}</CardTitle>
          <CardDescription>Reservas de hoy y anteriores que todavía deben plata</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {due.length === 0 ? (
            <p className="text-muted-foreground flex items-center gap-2 px-6 pb-2 text-sm">
              <Receipt className="size-4" /> Nada pendiente de cobro.
            </p>
          ) : (
            <ul className="divide-y border-t">
              {due.map((r) => (
                <Row key={r.booking_id} r={r} amount={r.balance_cents ?? 0} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>A devolver · {formatARS(totalRefunds)}</CardTitle>
          <CardDescription>Reservas canceladas con seña cobrada que no se devolvió ni se retuvo</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {refunds.length === 0 ? (
            <p className="text-muted-foreground px-6 pb-2 text-sm">Nada para devolver.</p>
          ) : (
            <ul className="divide-y border-t">
              {refunds.map((r) => (
                <Row key={r.booking_id} r={r} amount={-(r.balance_cents ?? 0)} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <p className="text-muted-foreground text-xs">
        Actualizado al {formatShortDate(new Date())} {formatTime(new Date())}.
      </p>
    </div>
  );
}
