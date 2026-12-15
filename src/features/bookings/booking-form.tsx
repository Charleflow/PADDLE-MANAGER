"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/features/auth/schemas";
import { formatTime } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { createManualBooking, loadDayAvailability, updateBooking } from "./actions";
import type { DayAvailability } from "./server";

function centsToInput(cents: number | null | undefined) {
  if (cents == null) return "";
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(cents / 100);
}

function FieldError({ errors }: { errors?: string[] }) {
  return errors?.length ? <p className="text-destructive text-sm">{errors[0]}</p> : null;
}

type Props = {
  availability: DayAvailability;
  today: string;
  /** Edición: la reserva actual. */
  booking?: { id: string; courtId: string; start: string; priceCents: number | null; notes: string | null };
  /** Alta: cliente ya elegido y turno sugerido (desde la agenda). */
  customer?: { id: string; full_name: string; phone_e164: string | null } | null;
  suggested?: { start?: string; courtId?: string };
};

export function BookingForm({ availability, today, booking, customer, suggested }: Props) {
  const editing = Boolean(booking);
  const [state, action, pending] = useActionState<FormState, FormData>(
    editing ? updateBooking : createManualBooking,
    {},
  );
  const [loading, startLoading] = useTransition();
  const [avail, setAvail] = useState(availability);
  const [date, setDate] = useState(availability.date);
  const [start, setStart] = useState(booking?.start ?? suggested?.start ?? "");
  const [courtId, setCourtId] = useState(booking?.courtId ?? suggested?.courtId ?? "");
  const [price, setPrice] = useState(() => {
    if (booking) return centsToInput(booking.priceCents);
    const slot = availability.slots.find((s) => s.start === (suggested?.start ?? ""));
    return centsToInput(slot?.courts[suggested?.courtId ?? ""]?.priceCents);
  });
  const [priceTouched, setPriceTouched] = useState(editing);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState(booking?.notes ?? "");
  const errors = state.fieldErrors ?? {};

  const slot = avail.slots.find((s) => s.start === start);
  const isCurrent = (s: string, c: string) => booking?.start === s && booking.courtId === c;
  const selectable = (s: DayAvailability["slots"][number]) =>
    (!s.past || booking?.start === s.start) && Object.values(s.courts).some((c) => !c.takenBy);

  function suggestPrice(nextStart: string, nextCourt: string) {
    if (priceTouched) return;
    const s = avail.slots.find((x) => x.start === nextStart);
    setPrice(centsToInput(s?.courts[nextCourt]?.priceCents));
  }

  function changeDate(next: string) {
    setDate(next);
    setStart("");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(next)) return;
    startLoading(async () => {
      const data = await loadDayAvailability(next, booking?.id);
      if (data) setAvail(data);
    });
  }

  return (
    <form action={action} className="grid gap-6">
      {booking && <input type="hidden" name="bookingId" value={booking.id} />}

      {!editing && (
        <fieldset className="grid gap-4">
          <legend className="mb-2 text-sm font-semibold">Cliente</legend>
          {customer ? (
            <div className="bg-muted/50 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3">
              <input type="hidden" name="customerId" value={customer.id} />
              <div>
                <p className="font-medium">{customer.full_name}</p>
                <p className="text-muted-foreground text-sm">
                  {customer.phone_e164 ? formatPhone(customer.phone_e164) : "Sin teléfono"}
                </p>
              </div>
              <Link href="/reservas/nueva" className="text-primary text-sm underline underline-offset-4">
                Otro cliente
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
              <div className="grid gap-2">
                <Label htmlFor="phone">Teléfono (WhatsApp)</Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="388 412-3456"
                />
                <FieldError errors={errors.phone} />
                <p className="text-muted-foreground text-xs">Si ya es cliente, se usa su ficha.</p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="fullName">Nombre y apellido</Label>
                <Input
                  id="fullName"
                  name="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="off"
                />
                <FieldError errors={errors.fullName} />
              </div>
            </div>
          )}
        </fieldset>
      )}

      <fieldset className="grid gap-4">
        <legend className="mb-2 text-sm font-semibold">Turno</legend>
        <div className="grid gap-4 sm:grid-cols-3 sm:items-start">
          <div className="grid gap-2">
            <Label htmlFor="date">Fecha</Label>
            <Input
              id="date"
              name="date"
              type="date"
              min={editing ? undefined : today}
              value={date}
              onChange={(e) => changeDate(e.target.value)}
            />
            <FieldError errors={errors.date} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="start" className="flex items-center gap-2">
              Horario {loading && <Loader2 className="size-3.5 animate-spin" />}
            </Label>
            <NativeSelect
              id="start"
              name="start"
              value={slot ? start : ""}
              disabled={loading}
              onChange={(e) => {
                const next = e.target.value;
                setStart(next);
                const s = avail.slots.find((x) => x.start === next);
                const keep = s && courtId && !s.courts[courtId]?.takenBy;
                const nextCourt = keep ? courtId : (avail.courts.find((c) => s && !s.courts[c.id]?.takenBy)?.id ?? "");
                setCourtId(nextCourt);
                suggestPrice(next, nextCourt);
              }}
            >
              <option value="" disabled>
                {avail.slots.some(selectable) ? "Elegí un turno" : "No hay turnos libres ese día"}
              </option>
              {avail.slots.map((s) => (
                <option key={s.start} value={s.start} disabled={!selectable(s)}>
                  {formatTime(new Date(s.start))} a {formatTime(new Date(s.end))}
                  {s.past ? " (pasado)" : !selectable(s) ? " (completo)" : ""}
                </option>
              ))}
            </NativeSelect>
            <FieldError errors={errors.start} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="courtId">Cancha</Label>
            <NativeSelect
              id="courtId"
              name="courtId"
              value={courtId}
              disabled={!slot}
              onChange={(e) => {
                setCourtId(e.target.value);
                suggestPrice(start, e.target.value);
              }}
            >
              <option value="" disabled>
                Elegí la cancha
              </option>
              {avail.courts.map((c) => {
                const taken = slot?.courts[c.id]?.takenBy;
                return (
                  <option key={c.id} value={c.id} disabled={Boolean(taken) && !isCurrent(start, c.id)}>
                    {c.name}
                    {taken ? ` (${taken})` : ""}
                  </option>
                );
              })}
            </NativeSelect>
            <FieldError errors={errors.courtId} />
          </div>
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-[14rem_1fr] sm:items-start">
        <div className="grid gap-2">
          <Label htmlFor="price">Precio ($)</Label>
          <Input
            id="price"
            name="price"
            inputMode="decimal"
            value={price}
            onChange={(e) => {
              setPrice(e.target.value);
              setPriceTouched(true);
            }}
            placeholder="Sin precio"
          />
          <FieldError errors={errors.price} />
          {slot && courtId && slot.courts[courtId]?.priceCents != null && (
            <p className="text-muted-foreground text-xs">
              Lista: {formatARS(slot.courts[courtId].priceCents!)}
            </p>
          )}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="notes">Notas (opcional)</Label>
          <Input id="notes" name="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || loading || !slot || !courtId}>
          {pending && <Loader2 className="animate-spin" />}
          {editing ? "Guardar cambios" : "Confirmar reserva"}
        </Button>
        {booking && (
          <Button asChild variant="ghost">
            <Link href={`/reservas/${booking.id}`}>Volver</Link>
          </Button>
        )}
      </div>
      <FormMessage state={state} />
    </form>
  );
}
