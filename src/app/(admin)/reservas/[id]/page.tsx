import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, CheckCircle2, Lock, MessageCircle, Pencil } from "lucide-react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AttendanceButtons, CancelBookingForm } from "@/features/bookings/booking-actions";
import { getBooking } from "@/features/bookings/queries";
import { PaymentsPanel } from "@/features/payments/payments-panel";
import { BOOKING_STATUS, whatsappHref } from "@/features/customers/labels";
import { getCurrentUser } from "@/lib/auth";
import { formatDayShort, formatShortDate, formatTime, todayInBusinessTz } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { can } from "@/lib/roles";

export const metadata: Metadata = { title: "Reserva" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EVENT_LABEL: Record<string, string> = {
  booking_created: "Reserva cargada a mano",
  request_approved: "Solicitud aprobada",
  booking_updated: "Reserva modificada",
  booking_cancelled: "Reserva cancelada",
  block_created: "Horario bloqueado",
  block_removed: "Bloqueo quitado",
  attendance_set: "Asistencia marcada",
  payment_recorded: "Pago registrado",
  payment_voided: "Pago anulado",
  deposit_retained: "Seña retenida por el complejo",
  deposit_released: "Seña vuelve a figurar a devolver",
};
const ATTENDANCE: Record<string, string> = { completed: "jugaron", no_show: "no vinieron", confirmed: "sin marcar" };

export default function Page({ params, searchParams }: PageProps<"/reservas/[id]">) {
  return (
    <>
      <BackLink href="/reservas">Reservas</BackLink>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Detail params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Detail({ params, searchParams }: Pick<PageProps<"/reservas/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [user, data, query] = await Promise.all([getCurrentUser(), getBooking(id), searchParams]);
  if (!data) notFound();
  const { booking: b, events, paidCents, balanceCents, payments } = data;
  const start = new Date(b.starts_at);
  const end = new Date(b.ends_at);
  const isBlock = b.kind === "block";
  const canManage = can(user.role, "manageBookings");
  const started = start.getTime() <= new Date().getTime();
  const st = BOOKING_STATUS[b.status];
  const notice = query.creada
    ? "Reserva confirmada."
    : query.guardada
      ? "Cambios guardados."
      : query.cancelada
        ? isBlock
          ? "Bloqueo quitado."
          : "Reserva cancelada."
        : null;

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      {notice && (
        <Alert variant="success">
          <CheckCircle2 />
          <span>{notice}</span>
        </Alert>
      )}
      <PageHeader
        title={isBlock ? "Horario bloqueado" : (b.customers?.full_name ?? "Reserva")}
        description={
          <span className="first-letter:uppercase">
            {formatDayShort(start)} · {formatTime(start)} a {formatTime(end)} · {b.courts?.name}
          </span>
        }
        actions={
          <Button asChild variant="outline">
            <Link href={`/agenda?vista=dia&fecha=${todayInBusinessTz(start)}`}>
              <CalendarDays /> Ver en la agenda
            </Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="grid gap-5">
          <div className="flex flex-wrap items-center gap-2">
            {isBlock ? (
              <Badge variant={b.status === "cancelled" ? "outline" : "secondary"}>
                <Lock className="size-3" /> {b.status === "cancelled" ? "Bloqueo quitado" : "Bloqueado"}
              </Badge>
            ) : (
              <Badge variant={st.variant}>{st.label}</Badge>
            )}
            {b.request_id && <Badge variant="outline">Vino de una solicitud</Badge>}
          </div>

          {isBlock ? (
            <p>{b.block_reason ?? "Sin motivo"}</p>
          ) : (
            <>
              {b.customers && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
                  <div>
                    <Link href={`/clientes/${b.customers.id}`} className="font-medium hover:underline">
                      {b.customers.full_name}
                    </Link>
                    <p className="text-muted-foreground text-sm">
                      {b.customers.phone_e164 ? formatPhone(b.customers.phone_e164) : "Sin teléfono"}
                    </p>
                  </div>
                  {b.customers.phone_e164 && (
                    <Button asChild variant="outline" size="sm">
                      <a href={whatsappHref(b.customers.phone_e164)} target="_blank" rel="noreferrer">
                        <MessageCircle /> WhatsApp
                      </a>
                    </Button>
                  )}
                </div>
              )}
              <dl className="grid grid-cols-3 gap-3 text-sm tabular-nums">
                <div>
                  <dt className="text-muted-foreground text-xs">Precio</dt>
                  <dd className="text-base font-semibold">{b.price_cents != null ? formatARS(b.price_cents) : "Sin precio"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">Pagado</dt>
                  <dd className="text-base font-semibold">{formatARS(paidCents)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">{b.status === "cancelled" ? (b.deposit_retained ? "Retenido" : "A devolver") : "Saldo"}</dt>
                  <dd className="text-base font-semibold">
                    {balanceCents == null ? "—" : formatARS(b.deposit_retained ? paidCents : Math.abs(balanceCents))}
                  </dd>
                </div>
              </dl>
              {b.notes && <p className="bg-muted rounded-md px-3 py-2 text-sm">{b.notes}</p>}
            </>
          )}

          {b.status === "cancelled" && (
            <p className="text-muted-foreground text-sm">
              {isBlock ? "Quitado" : "Cancelada"} el {b.cancelled_at && formatShortDate(new Date(b.cancelled_at))}
              {b.cancel_reason && ` · Motivo: ${b.cancel_reason}`}
            </p>
          )}

          {!isBlock && b.status !== "cancelled" && started && (
            <div className="grid gap-2">
              <p className="text-sm font-medium">¿Vinieron a jugar?</p>
              <AttendanceButtons bookingId={b.id} status={b.status} />
            </div>
          )}

          {canManage && b.status === "confirmed" && (
            <div className="flex flex-wrap items-start gap-2 border-t pt-4">
              {!isBlock && (
                <Button asChild variant="outline">
                  <Link href={`/reservas/${b.id}/editar`}>
                    <Pencil /> Modificar
                  </Link>
                </Button>
              )}
              <CancelBookingForm bookingId={b.id} isBlock={isBlock} />
            </div>
          )}
        </CardContent>
      </Card>

      {!isBlock && (
        <Card>
          <CardHeader>
            <CardTitle>Pagos</CardTitle>
            <CardDescription>Señas, saldos y devoluciones de esta reserva</CardDescription>
          </CardHeader>
          <CardContent>
            <PaymentsPanel
              bookingId={b.id}
              status={b.status}
              priceCents={b.price_cents}
              paidCents={paidCents}
              retained={b.deposit_retained}
              payments={payments}
              canVoid={can(user.role, "voidPayments")}
              canManage={canManage}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Historial</CardTitle>
          <CardDescription>Quién hizo cada cambio</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y border-t">
            {events.map((e) => {
              const payload = (e.payload ?? {}) as { status?: string; reason?: string; amount_cents?: number; type?: string };
              return (
                <li key={e.id} className="flex flex-wrap justify-between gap-2 px-6 py-3 text-sm">
                  <span>
                    {EVENT_LABEL[e.action] ?? e.action}
                    {e.action === "attendance_set" && payload.status && `: ${ATTENDANCE[payload.status] ?? payload.status}`}
                    {payload.amount_cents != null && ` · ${payload.type === "refund" ? "−" : ""}${formatARS(payload.amount_cents)}`}
                    {payload.reason && ` · ${payload.reason}`}
                  </span>
                  <span className="text-muted-foreground">
                    {formatShortDate(new Date(e.created_at))} {formatTime(new Date(e.created_at))}
                    {e.profiles?.full_name && ` · ${e.profiles.full_name}`}
                  </span>
                </li>
              );
            })}
            <li className="text-muted-foreground px-6 py-3 text-sm">
              Creada el {formatShortDate(new Date(b.created_at))} {formatTime(new Date(b.created_at))}
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
