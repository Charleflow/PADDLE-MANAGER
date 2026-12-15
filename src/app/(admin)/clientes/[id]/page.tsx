import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, CheckCircle2, MessageCircle, Phone } from "lucide-react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomerForm } from "@/features/customers/customer-form";
import {
  BOOKING_STATUS,
  PAYMENT_METHOD,
  PAYMENT_TYPE,
  REQUEST_SOURCE,
  REQUEST_STATUS,
  whatsappHref,
} from "@/features/customers/labels";
import { getCustomerDetail } from "@/features/customers/queries";
import { formatShortDate, formatTime, todayInBusinessTz } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { formatPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "Cliente" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function Page({
  params,
  searchParams,
}: PageProps<"/clientes/[id]">) {
  return (
    <>
      <BackLink href="/clientes">Clientes</BackLink>
      <Suspense fallback={<Skeleton className="h-[32rem]" />}>
        <CustomerDetail params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function when(startsAt: string, endsAt: string) {
  const s = new Date(startsAt);
  return `${formatShortDate(s)} · ${formatTime(s)} a ${formatTime(new Date(endsAt))}`;
}

async function CustomerDetail({
  params,
  searchParams,
}: Pick<PageProps<"/clientes/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const detail = await getCustomerDetail(id);
  if (!detail) notFound();
  const { nuevo } = await searchParams;
  const { customer: c, bookings, requests, payments } = detail;

  const stats = [
    { label: "Reservas", value: String(c.bookings_count ?? 0) },
    { label: "Canceladas", value: String(c.cancelled_count ?? 0) },
    { label: "No vino", value: String(c.no_show_count ?? 0) },
    { label: "Pagado", value: formatARS(c.paid_cents ?? 0) },
    { label: "Debe", value: formatARS(Math.max(0, c.due_cents ?? 0)) },
  ];

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      {nuevo && (
        <Alert variant="success">
          <CheckCircle2 />
          <span>Cliente creado.</span>
        </Alert>
      )}
      <PageHeader
        title={c.full_name ?? "Cliente"}
        description={
          <>
            {c.phone_e164 ? formatPhone(c.phone_e164) : "Sin teléfono"}
            {c.email && ` · ${c.email}`}
            {c.created_at &&
              ` · cliente desde ${formatShortDate(new Date(c.created_at))}`}
          </>
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/solicitudes/nueva?cliente=${c.id}`}>
                <CalendarPlus /> Nueva solicitud
              </Link>
            </Button>
            {c.phone_e164 && (
              <>
                <Button asChild>
                  <a
                    href={whatsappHref(c.phone_e164)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle /> WhatsApp
                  </a>
                </Button>
                <Button asChild variant="outline">
                  <a href={`tel:${c.phone_e164}`}>
                    <Phone /> Llamar
                  </a>
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {stats.map((s) => (
          <Card key={s.label} className="gap-1 p-4">
            <p className="text-muted-foreground text-xs">{s.label}</p>
            <p className="text-lg font-semibold tabular-nums">{s.value}</p>
          </Card>
        ))}
      </div>

      {c.next_booking_at && (
        <p className="text-sm">
          Próxima reserva:{" "}
          <strong>
            {formatShortDate(new Date(c.next_booking_at))} a las{" "}
            {formatTime(new Date(c.next_booking_at))}
          </strong>
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Reservas</CardTitle>
          <CardDescription>
            Incluye las canceladas, con su motivo
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {bookings.length === 0 ? (
            <p className="text-muted-foreground px-6 pb-2 text-sm">
              Sin reservas todavía.
            </p>
          ) : (
            <ul className="divide-y border-t">
              {bookings.map((b) => {
                const st = BOOKING_STATUS[b.status];
                const due =
                  b.status === "cancelled"
                    ? 0
                    : (b.price_cents ?? 0) - b.paid_cents;
                return (
                  <li
                    key={b.id}
                    className="grid gap-1 px-6 py-3 sm:grid-cols-[1fr_auto] sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        <Link
                          href={`/agenda?vista=dia&fecha=${todayInBusinessTz(new Date(b.starts_at))}`}
                          className="hover:underline"
                        >
                          {when(b.starts_at, b.ends_at)}
                        </Link>
                        <span className="text-muted-foreground font-normal">
                          {b.courts?.name}
                        </span>
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </p>
                      {b.status === "cancelled" && b.cancel_reason && (
                        <p className="text-muted-foreground text-sm">
                          Motivo: {b.cancel_reason}
                        </p>
                      )}
                      {b.notes && (
                        <p className="text-muted-foreground text-sm">
                          {b.notes}
                        </p>
                      )}
                    </div>
                    <p className="text-sm tabular-nums sm:text-right">
                      {b.price_cents != null
                        ? formatARS(b.price_cents)
                        : "Sin precio"}
                      {b.paid_cents !== 0 && (
                        <span className="text-muted-foreground block text-xs">
                          Pagado {formatARS(b.paid_cents)}
                          {due > 0 && ` · debe ${formatARS(due)}`}
                        </span>
                      )}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle>Solicitudes</CardTitle>
            <CardDescription>Pedidos de turno, aprobados o no</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {requests.length === 0 ? (
              <p className="text-muted-foreground px-6 pb-2 text-sm">
                Sin solicitudes.
              </p>
            ) : (
              <ul className="divide-y border-t">
                {requests.map((r) => {
                  const st = REQUEST_STATUS[r.status];
                  return (
                    <li key={r.id} className="px-6 py-3 text-sm">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">
                          {when(r.starts_at, r.ends_at)}
                        </span>
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </p>
                      <p className="text-muted-foreground">
                        {REQUEST_SOURCE[r.source]}
                        {r.courts?.name && ` · ${r.courts.name}`}
                        {r.rejection_reason && ` · ${r.rejection_reason}`}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pagos</CardTitle>
            <CardDescription>Señas, saldos y devoluciones</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {payments.length === 0 ? (
              <p className="text-muted-foreground px-6 pb-2 text-sm">
                Sin pagos registrados.
              </p>
            ) : (
              <ul className="divide-y border-t">
                {payments.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-6 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium">
                        {PAYMENT_TYPE[p.type]} · {PAYMENT_METHOD[p.method]}
                      </p>
                      <p className="text-muted-foreground">
                        {formatShortDate(new Date(p.paid_at))}, turno del{" "}
                        {formatShortDate(new Date(p.bookings.starts_at))}
                      </p>
                    </div>
                    <p
                      className={
                        p.type === "refund"
                          ? "text-destructive tabular-nums"
                          : "tabular-nums"
                      }
                    >
                      {p.type === "refund" ? "−" : ""}
                      {formatARS(p.amount_cents)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Datos del cliente</CardTitle>
          <CardDescription>
            Los clientes no se borran para no perder su historial
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CustomerForm customer={c} />
        </CardContent>
      </Card>
    </div>
  );
}
