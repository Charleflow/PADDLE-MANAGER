import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck2, CircleAlert, Inbox, Lock, SquareDashed } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getTodaySummary } from "@/features/dashboard/queries";
import { getCurrentUser } from "@/lib/auth";
import { formatLongDate, formatTime } from "@/lib/dates";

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
  const summary = await getTodaySummary();
  const stats = [
    { label: "Reservas hoy", value: summary.reservations, icon: CalendarCheck2 },
    { label: "Turnos libres hoy", value: summary.freeSlots, icon: SquareDashed },
    { label: "Solicitudes pendientes", value: summary.pendingRequests, icon: Inbox, href: "/solicitudes" },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 [&>*]:min-w-0">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {stats.map(({ label, value, icon: Icon, href }) => {
          const card = (
            <Card className="h-full gap-1 px-3 py-3 sm:gap-2 sm:px-6 sm:py-5">
              <Icon className="text-primary size-5" />
              <p className="text-2xl font-semibold tabular-nums sm:text-3xl">{value}</p>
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
          <CardTitle>Turnos de hoy</CardTitle>
          <CardDescription className="first-letter:uppercase">{formatLongDate(summary.day)}</CardDescription>
        </CardHeader>
        <CardContent className="px-4 sm:px-6">
          {summary.items.length === 0 ? (
            <p className="text-muted-foreground text-sm">No hay reservas ni bloqueos para hoy.</p>
          ) : (
            <ul className="divide-y">
              {summary.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3 sm:gap-4">
                  <span className="w-24 shrink-0 text-sm font-medium tabular-nums sm:w-28">
                    {formatTime(new Date(item.startsAt))} a {formatTime(new Date(item.endsAt))}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {item.kind === "block" && <Lock className="text-muted-foreground mr-1 inline size-3.5" />}
                    {item.label}
                  </span>
                  <Badge variant={item.kind === "block" ? "outline" : "secondary"} className="shrink-0">
                    {item.courtName}
                  </Badge>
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
      <div className="grid grid-cols-3 gap-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}
