import { Suspense } from "react";
import type { Metadata } from "next";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ScheduleForm } from "@/features/settings/schedule-form";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Horarios y turnos" };

export default function Page() {
  return (
    <>
      <BackLink href="/configuracion">Configuración</BackLink>
      <PageHeader
        title="Horarios y turnos"
        description="Horario de atención y duración estándar de los turnos, en hora de Jujuy"
      />
      <Suspense fallback={<Skeleton className="h-80" />}>
        <Schedule />
      </Suspense>
    </>
  );
}

async function Schedule() {
  await requirePermission("manageSettings");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_settings")
    .select("open_time, close_time, slot_minutes, request_expiry_hours")
    .eq("id", 1)
    .single();
  if (error) throw error;

  return (
    <Card>
      <CardContent>
        <ScheduleForm
          initial={{
            openTime: data.open_time.slice(0, 5),
            closeTime: data.close_time.slice(0, 5),
            slotMinutes: data.slot_minutes,
            requestExpiryHours: data.request_expiry_hours,
          }}
        />
      </CardContent>
    </Card>
  );
}
