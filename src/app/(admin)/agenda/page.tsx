import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { parseAgendaParams, rangeFor } from "@/features/agenda/calendar";
import { DayView } from "@/features/agenda/day-view";
import { MonthView } from "@/features/agenda/month-view";
import { getAgendaData } from "@/features/agenda/queries";
import { AgendaToolbar } from "@/features/agenda/toolbar";
import { WeekView } from "@/features/agenda/week-view";
import { getCurrentUser } from "@/lib/auth";
import { todayInBusinessTz } from "@/lib/dates";
import { can } from "@/lib/roles";

export const metadata: Metadata = { title: "Agenda" };

export default function AgendaPage({ searchParams }: PageProps<"/agenda">) {
  return (
    <>
      <PageHeader title="Agenda" description="Turnos de las canchas por día, semana y mes" />
      <Suspense fallback={<Skeleton className="h-[32rem]" />}>
        <Agenda searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Agenda({ searchParams }: Pick<PageProps<"/agenda">, "searchParams">) {
  const user = await getCurrentUser();
  const today = todayInBusinessTz();
  const { view, date } = parseAgendaParams(await searchParams, today);
  const [from, to] = rangeFor(view, date);
  const data = await getAgendaData(from, to);

  return (
    <>
      <AgendaToolbar view={view} date={date} today={today} />
      {view === "dia" && data.days[0] && (
        <DayView day={data.days[0]} courts={data.courts} canManage={can(user.role, "manageBookings")} />
      )}
      {view === "semana" && <WeekView days={data.days} courts={data.courts} today={today} />}
      {view === "mes" && <MonthView days={data.days} date={date} today={today} />}
    </>
  );
}
