import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Inbox,
  Lock,
  SquareDashed,
  Undo2,
  UserCheck,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getAttention, getTodaySummary } from "@/features/dashboard/queries";
import { getCurrentUser } from "@/lib/auth";
import { formatLongDate, formatTime } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { can } from "@/lib/roles";

export const metadata: Metadata = { title: "Inicio" };

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <>
      <Suspense fallback={<Skeleton className="mb-6 h-14 w-72" />}>
        <Greeting />
      </Suspense>
      <Suspense fallback={null}>
        <PermissionNotice searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<SummarySkeleton />}>
        <TodaySummary />
      </Suspense>
    </>
  );
}

async function Greeting() {
  const user = await getCurrentUser();
  const firstName = user.fullName.split(" ")[0];
  return <PageHeader title={`Hola, ${firstName}`} description={formatLongDate(new Date())} />;
}

async function PermissionNotice({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">) {
  const { error } = await searchParams;
  if (error !== "permiso") return null;
  return (
    <Alert variant="warning" className="mb-6">
      <CircleAlert />
      <span>No tenés permiso para entrar a esa sección.</span>
    </Alert>
  );
}

async function TodaySummary() {
  const [summary, attention, user] = await Promise.all([getTodaySummary(), getAttention(), getCurrentUser()]);
  const stats = [
    { label: "Reservas hoy", value: String(summary.reservations), icon: CalendarCheck2, href: "/agenda" },
    { label: "Turnos libres hoy", value: String(summary.freeSlots), icon: SquareDashed, href: "/agenda" },
    { label: "Solicitudes pendientes", value: String(summary.pendingRequests), icon: Inbox, href: "/solicitudes" },
    { label: "Cobrado hoy", value: formatARS(attention.cashTodayCents), icon: Wallet, href: "/pagos" },
  ];
  const alerts = [
    attention.requestsSoon > 0 && {
      href: "/solicitudes",
      icon: Inbox,
      text: `${attention.requestsSoon} ${attention.requestsSoon === 1 ? "solicitud pide" : "solicitudes piden"} turno en las próximas 24 horas`,
    },
    attention.unmarked > 0 && {
      href: "/reservas?ver=pasadas",
      icon: UserCheck,
      text: `${attention.unmarked} ${attention.unmarked === 1 ? "turno terminado" : "turnos terminados"} sin marcar si vinieron`,
    },
    attention.dueCount > 0 && {
      href: "/pagos?ver=pendientes",
      icon: Wallet,
      text: `${attention.dueCount} ${attention.dueCount === 1 ? "reserva debe" : "reservas deben"} ${formatARS(attention.dueCents)}`,
    },
    attention.refundCount > 0 && {
      href: "/pagos?ver=pendientes",
      icon: Undo2,
      text: `${formatARS(attention.refundCents)} de señas para devolver o retener`,
    },
  ].filter(Boolean) as { href: string; icon: typeof Inbox; text: string }[];

  return (
    <div className="grid grid-cols-1 gap-6 [&>*]:min-w-0">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, href }) => {
          const card = (
            <Card className="h-full gap-1 px-3 py-3 sm:gap-2 sm:px-6 sm:py-5">
              <Icon className="text-primary size-5" />
              <p className="truncate text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</p>
              <p className="text-muted-foreground text-xs leading-tight sm:text-sm">{label}</p>
            </Card>
          );
          return href ? (
            <Link key={label} href={href} className="min-w-0">
              {card}
            </Link>
          ) : (
            <div key={label} className="min-w-0">
              {card}
            </div>
          );
        })}
      </div>

      <Card>
        <CardHeader className="px-4 sm:px-6">
          <CardTitle>Para atender</CardTitle>
        </CardHeader>
        <CardContent className="px-4 sm:px-6">
          {alerts.length === 0 ? (
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <CheckCircle2 className="text-primary size-4" /> Todo al día.
            </p>
          ) : (
            <ul className="grid gap-1">
              {alerts.map((a) => (
                <li key={a.text}>
                  <Link href={a.href} className="hover:bg-muted/60 -mx-2 flex items-center gap-3 rounded-md px-2 py-2 text-sm">
                    <a.icon className="text-primary size-4 shrink-0" />
                    <span className="flex-1">{a.text}</span>
                    <ChevronRight className="text-muted-foreground size-4" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {can(user.role, "viewStats") && (
        <Link href="/estadisticas" className="text-primary -mt-3 inline-flex w-fit items-center gap-1 text-sm font-medium">
          <BarChart3 className="size-4" /> Ver ocupación e ingresos del mes
        </Link>
      )}

      <Card>
        <CardHeader className="px-4 sm:px-6">
          <CardTitle>Turnos de hoy</CardTitle>
          <CardDescription className="first-letter:uppercase">{formatLongDate(summary.day)}</CardDescription>
        </CardHeader>
        <CardContent className="px-4 sm:px-6">
          {summary.items.length === 0 ? (
            <p className="text-muted-foreground text-sm">No hay reservas ni bloqueos para hoy.</p>
          ) : (
            <ul className="divide-y">
              {summary.items.map((item) => (
                <li key={item.id}>
                  <Link href={`/reservas/${item.id}`} className="hover:bg-muted/50 -mx-2 flex items-center gap-3 rounded-md px-2 py-3 sm:gap-4">
                    <span className="w-24 shrink-0 text-sm font-medium tabular-nums sm:w-28">
                      {formatTime(new Date(item.startsAt))} a {formatTime(new Date(item.endsAt))}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {item.kind === "block" && <Lock className="text-muted-foreground mr-1 inline size-3.5" />}
                      {item.label}
                      {item.dueCents !== null && (
                        <span className="text-muted-foreground block text-xs">
                          {item.status === "completed"
                            ? "Jugaron"
                            : item.status === "no_show"
                              ? "No vinieron"
                              : item.dueCents > 0
                                ? `Debe ${formatARS(item.dueCents)}`
                                : "Pagada"}
                        </span>
                      )}
                    </span>
                    <Badge variant={item.kind === "block" ? "outline" : "secondary"} className="shrink-0">
                      {item.courtName}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SummarySkeleton() {
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}
