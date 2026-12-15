import { Suspense } from "react";
import type { Metadata } from "next";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BookingForm } from "@/features/bookings/booking-form";
import { getDayAvailability } from "@/features/bookings/server";
import { requirePermission } from "@/lib/auth";
import { todayInBusinessTz } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nueva reserva" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown) => (typeof v === "string" ? v : undefined);

export default function Page({ searchParams }: PageProps<"/reservas/nueva">) {
  return (
    <>
      <BackLink href="/reservas">Reservas</BackLink>
      <PageHeader
        title="Nueva reserva"
        description="Cargá una reserva confirmada directamente, sin pasar por solicitudes"
      />
      <Card>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-80" />}>
            <Form searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/reservas/nueva">, "searchParams">) {
  await requirePermission("manageBookings");
  const params = await searchParams;
  const today = todayInBusinessTz(new Date());
  const fecha = str(params.fecha);
  const date = fecha && ISO_DATE.test(fecha) && fecha >= today ? fecha : today;
  const cliente = str(params.cliente);
  const cancha = str(params.cancha);
  const supabase = await createClient();
  const [availability, customerRes] = await Promise.all([
    getDayAvailability(supabase, date),
    cliente && UUID.test(cliente)
      ? supabase.from("customers").select("id, full_name, phone_e164").eq("id", cliente).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const inicio = str(params.inicio);
  const slot = availability.slots.find((s) => s.start === inicio && !s.past);
  const courtId = cancha && slot && !slot.courts[cancha]?.takenBy ? cancha : undefined;

  return (
    <BookingForm
      availability={availability}
      today={today}
      customer={customerRes.data}
      suggested={{ start: slot?.start, courtId }}
    />
  );
}
