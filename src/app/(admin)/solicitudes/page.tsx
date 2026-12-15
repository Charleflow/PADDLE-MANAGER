import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Inbox, MessageCircle, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { REQUEST_SOURCE, REQUEST_STATUS } from "@/features/customers/labels";
import { approvedMessage, rejectedMessage, whatsappMessageHref } from "@/features/requests/messages";
import { getDecidedRequest, getPendingRequests, getRequestHistory } from "@/features/requests/queries";
import { RequestCard } from "@/features/requests/request-card";
import { getCurrentUser } from "@/lib/auth";
import { formatDayShort, formatShortDate, formatTime, todayInBusinessTz } from "@/lib/dates";
import { can } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { Inbox as WhatsAppInbox } from "@/features/whatsapp/inbox";
import { countInbox, getInbox, sentForRequest } from "@/features/whatsapp/queries";
import { SendDecisionButton } from "@/features/whatsapp/send-button";
import { getSendConfig, getWebhookConfig } from "@/lib/whatsapp/config";

export const metadata: Metadata = { title: "Solicitudes" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function Page({ searchParams }: PageProps<"/solicitudes">) {
  return (
    <>
      <PageHeader
        title="Solicitudes"
        description="Pedidos de turno que esperan confirmación"
        actions={
          <Button asChild>
            <Link href="/solicitudes/nueva">
              <Plus /> Nueva solicitud
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Requests searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Requests({ searchParams }: Pick<PageProps<"/solicitudes">, "searchParams">) {
  const params = await searchParams;
  const view = params.vista === "historial" ? "historial" : params.vista === "whatsapp" ? "whatsapp" : "pendientes";
  const unread = await countInbox();
  const resolved = typeof params.resuelta === "string" && UUID.test(params.resuelta) ? params.resuelta : null;

  return (
    <div className="grid gap-4 [&>*]:min-w-0">
      {params.cargada && (
        <Alert variant="success">
          <CheckCircle2 />
          <span>Solicitud cargada.</span>
        </Alert>
      )}
      {resolved && <DecidedNotice id={resolved} />}
      <nav className="bg-muted inline-flex w-fit rounded-lg p-1 text-sm" aria-label="Vista">
        {[
          { href: "/solicitudes", label: "Pendientes", active: view === "pendientes" },
          { href: "/solicitudes?vista=whatsapp", label: "WhatsApp", active: view === "whatsapp", count: unread },
          { href: "/solicitudes?vista=historial", label: "Historial", active: view === "historial" },
        ].map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.active ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 font-medium",
              t.active ? "bg-background shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            {"count" in t && t.count ? (
              <span className="bg-primary text-primary-foreground ml-1.5 rounded-full px-1.5 py-0.5 text-xs tabular-nums">
                {t.count}
              </span>
            ) : null}
          </Link>
        ))}
      </nav>
      {view === "historial" ? <History /> : view === "whatsapp" ? <WhatsApp /> : <Pending />}
    </div>
  );
}

async function Pending() {
  const [user, requests] = await Promise.all([getCurrentUser(), getPendingRequests()]);
  const canDecide = can(user.role, "decideRequests");

  if (requests.length === 0) {
    return (
      <Card className="text-muted-foreground flex flex-col items-center gap-2 p-10 text-center text-sm">
        <Inbox className="size-8" />
        No hay solicitudes pendientes.
      </Card>
    );
  }

  // Agrupadas por día del turno pedido.
  const groups = new Map<string, typeof requests>();
  for (const r of requests) {
    const day = todayInBusinessTz(new Date(r.startsAt));
    groups.set(day, [...(groups.get(day) ?? []), r]);
  }

  return (
    <div className="grid gap-6">
      <p className="text-muted-foreground text-sm">
        {requests.length} {requests.length === 1 ? "solicitud pendiente" : "solicitudes pendientes"}, ordenadas por fecha del
        turno.
      </p>
      {[...groups].map(([day, items]) => (
        <section key={day} className="grid gap-3">
          <h2 className="text-sm font-semibold first-letter:uppercase">{formatDayShort(new Date(items[0].startsAt))}</h2>
          {items.map((r) => (
            <RequestCard key={r.id} request={r} canDecide={canDecide} />
          ))}
        </section>
      ))}
    </div>
  );
}

async function WhatsApp() {
  const messages = await getInbox();
  return <WhatsAppInbox messages={messages} configured={getWebhookConfig() !== null} />;
}

async function History() {
  const rows = await getRequestHistory();
  if (rows.length === 0) {
    return <Card className="text-muted-foreground p-10 text-center text-sm">Todavía no hay solicitudes resueltas.</Card>;
  }
  return (
    <Card className="gap-0 divide-y p-0">
      {rows.map((r) => {
        const st = REQUEST_STATUS[r.status];
        const start = new Date(r.starts_at);
        return (
          <div key={r.id} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <Link href={`/clientes/${r.customers?.id}`} className="font-medium hover:underline">
                  {r.customers?.full_name}
                </Link>
                <Badge variant={st.variant}>{st.label}</Badge>
              </p>
              <p className="text-muted-foreground">
                <span className="inline-block first-letter:uppercase">{formatDayShort(start)}</span> {formatTime(start)} a{" "}
                {formatTime(new Date(r.ends_at))}
                {r.courts?.name && ` · ${r.courts.name}`} · {REQUEST_SOURCE[r.source]}
                {r.rejection_reason && ` · ${r.rejection_reason}`}
              </p>
            </div>
            <p className="text-muted-foreground text-xs sm:text-right">
              {r.decided_at && `${formatShortDate(new Date(r.decided_at))} ${formatTime(new Date(r.decided_at))}`}
              {r.profiles?.full_name && <span className="block">por {r.profiles.full_name}</span>}
            </p>
          </div>
        );
      })}
    </Card>
  );
}

/** Aviso tras aprobar o rechazar, con el mensaje de WhatsApp listo para enviar. */
async function DecidedNotice({ id }: { id: string }) {
  const r = await getDecidedRequest(id);
  if (!r || !r.customers) return null;
  const approved = r.status === "approved";
  const canSend = getSendConfig() !== null;
  const phone = r.customers.phone_e164;
  const slot = { startsAt: r.starts_at, endsAt: r.ends_at, customerName: r.customers.full_name };
  const text = approved
    ? approvedMessage({ ...slot, courtName: r.courts?.name ?? "", priceCents: r.bookings?.price_cents ?? null })
    : rejectedMessage({ ...slot, reason: r.rejection_reason });

  return (
    <Alert variant={approved ? "success" : "default"} className="grid gap-3">
      <div className="flex items-center gap-2 font-medium">
        <CheckCircle2 className="size-4" />
        {approved
          ? `Reserva confirmada para ${r.customers.full_name}.`
          : `Solicitud de ${r.customers.full_name} rechazada.`}
      </div>
      <p className="bg-background/60 rounded-md border px-3 py-2 text-sm">{text}</p>
      {phone && canSend ? (
        <SendDecisionButton requestId={r.id} alreadySent={Boolean(await sentForRequest(r.id))} />
      ) : phone ? (
        <Button asChild size="sm" className="w-fit">
          <a href={whatsappMessageHref(phone, text)} target="_blank" rel="noreferrer">
            <MessageCircle /> Avisar por WhatsApp
          </a>
        </Button>
      ) : (
        <p className="text-muted-foreground text-sm">El cliente no tiene teléfono cargado: avisale por otro medio.</p>
      )}
    </Alert>
  );
}
