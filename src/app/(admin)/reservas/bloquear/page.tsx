import { Suspense } from "react";
import type { Metadata } from "next";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BlocksForm } from "@/features/bookings/blocks-form";
import { getSchedule } from "@/features/bookings/server";
import { requirePermission } from "@/lib/auth";
import { todayInBusinessTz } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Bloquear horarios" };

export default function Page() {
  return (
    <>
      <BackLink href="/reservas?ver=bloqueos">Reservas</BackLink>
      <PageHeader
        title="Bloquear horarios"
        description="Para torneos, mantenimiento o clases: uno o varios turnos seguidos, en una o más canchas"
      />
      <Card>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-72" />}>
            <Form />
          </Suspense>
        </CardContent>
      </Card>
    </>
  );
}

async function Form() {
  await requirePermission("manageBookings");
  const supabase = await createClient();
  const [schedule, courtsRes] = await Promise.all([
    getSchedule(supabase),
    supabase.from("courts").select("id, name").eq("active", true).order("sort_order").order("name"),
  ]);
  if (courtsRes.error) throw courtsRes.error;
  const now = new Date();
  return <BlocksForm schedule={schedule} courts={courtsRes.data} today={todayInBusinessTz(now)} now={now.getTime()} />;
}
