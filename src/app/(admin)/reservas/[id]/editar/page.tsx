import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BookingForm } from "@/features/bookings/booking-form";
import { getDayAvailability } from "@/features/bookings/server";
import { requirePermission } from "@/lib/auth";
import { todayInBusinessTz } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Modificar reserva" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function Page({ params }: PageProps<"/reservas/[id]/editar">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: Pick<PageProps<"/reservas/[id]/editar">, "params">) {
  await requirePermission("manageBookings");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const { data: b } = await supabase
    .from("bookings")
    .select("id, kind, status, court_id, starts_at, price_cents, notes, customers(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!b || b.kind !== "reservation") notFound();
  if (b.status !== "confirmed") redirect(`/reservas/${id}`);

  // El día de operación del turno (un turno de 00:00 pertenece al día anterior si cierra a medianoche).
  const date = todayInBusinessTz(new Date(b.starts_at));
  let availability = await getDayAvailability(supabase, date, id);
  if (!availability.slots.some((s) => s.start === new Date(b.starts_at).toISOString())) {
    const prev = new Date(new Date(b.starts_at).getTime() - 86_400_000);
    availability = await getDayAvailability(supabase, todayInBusinessTz(prev), id);
  }

  return (
    <>
      <BackLink href={`/reservas/${id}`}>Reserva</BackLink>
      <PageHeader title="Modificar reserva" description={`De ${b.customers?.full_name ?? "cliente"}: cambiá día, horario, cancha, precio o nota`} />
      <Card>
        <CardContent>
          <BookingForm
            availability={availability}
            today={todayInBusinessTz(new Date())}
            booking={{
              id: b.id,
              courtId: b.court_id,
              start: new Date(b.starts_at).toISOString(),
              priceCents: b.price_cents,
              notes: b.notes,
            }}
          />
        </CardContent>
      </Card>
    </>
  );
}
