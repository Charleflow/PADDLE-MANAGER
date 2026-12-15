"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/features/auth/schemas";
import { REQUEST_SOURCE } from "@/features/customers/labels";
import { formatPhone } from "@/lib/phone";
import { formatTime, generateSlots, type ScheduleConfig } from "@/lib/dates";
import { createRequest } from "./actions";
import { REQUEST_SOURCES } from "./schemas";

type Props = {
  schedule: ScheduleConfig;
  courts: { id: string; name: string }[];
  customer: { id: string; full_name: string; phone_e164: string | null } | null;
  today: string;
  /** Momento de carga de la página, para ocultar los turnos que ya empezaron. */
  now: number;
  initialDate?: string;
  /** Mensaje de WhatsApp del que se carga la solicitud. */
  message?: { id: string; body: string; name: string | null; phone: string } | null;
};

function FieldError({ id, errors }: { id: string; errors?: string[] }) {
  if (!errors?.length) return null;
  return (
    <p id={`${id}-error`} className="text-destructive text-sm">
      {errors[0]}
    </p>
  );
}

export function NewRequestForm({ schedule, courts, customer, today, now, initialDate, message }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(createRequest, {});
  const [fullName, setFullName] = useState(message?.name ?? "");
  const [phone, setPhone] = useState(message ? formatPhone(message.phone) : "");
  const [date, setDate] = useState(initialDate ?? today);
  const [start, setStart] = useState("");
  const [courtId, setCourtId] = useState("");
  const [source, setSource] = useState<string>("whatsapp");
  const [notes, setNotes] = useState("");
  const errors = state.fieldErrors ?? {};

  const slots = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
    return generateSlots(date, schedule).filter((s) => s.start.getTime() > now);
  }, [date, schedule, now]);
  const startValid = slots.some((s) => s.start.toISOString() === start);

  return (
    <form action={action} className="grid gap-6">
      {message && (
        <figure className="bg-muted/50 grid gap-1 rounded-lg border px-4 py-3 text-sm">
          <input type="hidden" name="messageId" value={message.id} />
          <figcaption className="text-muted-foreground text-xs">Mensaje recibido por WhatsApp</figcaption>
          <blockquote className="whitespace-pre-line">{message.body}</blockquote>
        </figure>
      )}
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
            <Link href="/solicitudes/nueva" className="text-primary text-sm underline underline-offset-4">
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
                aria-invalid={errors.phone ? true : undefined}
              />
              <FieldError id="phone" errors={errors.phone} />
              <p className="text-muted-foreground text-xs">Si ya es cliente, se usa su ficha.</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="fullName">Nombre y apellido</Label>
              <Input
                id="fullName"
                name="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Martina López"
                autoComplete="off"
                aria-invalid={errors.fullName ? true : undefined}
              />
              <FieldError id="fullName" errors={errors.fullName} />
            </div>
          </div>
        )}
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 text-sm font-semibold">Turno pedido</legend>
        <div className="grid gap-4 sm:grid-cols-3 sm:items-start">
          <div className="grid gap-2">
            <Label htmlFor="date">Fecha</Label>
            <Input
              id="date"
              name="date"
              type="date"
              min={today}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setStart("");
              }}
              aria-invalid={errors.date ? true : undefined}
            />
            <FieldError id="date" errors={errors.date} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="start">Horario</Label>
            <NativeSelect
              id="start"
              name="start"
              value={startValid ? start : ""}
              onChange={(e) => setStart(e.target.value)}
              aria-invalid={errors.start ? true : undefined}
            >
              <option value="" disabled>
                {slots.length ? "Elegí un turno" : "No quedan turnos ese día"}
              </option>
              {slots.map((s) => (
                <option key={s.start.toISOString()} value={s.start.toISOString()}>
                  {formatTime(s.start)} a {formatTime(s.end)}
                </option>
              ))}
            </NativeSelect>
            <FieldError id="start" errors={errors.start} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="courtId">Cancha</Label>
            <NativeSelect id="courtId" name="courtId" value={courtId} onChange={(e) => setCourtId(e.target.value)}>
              <option value="">Cualquiera</option>
              {courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-[14rem_1fr] sm:items-start">
        <div className="grid gap-2">
          <Label htmlFor="source">Llegó por</Label>
          <NativeSelect id="source" name="source" value={source} onChange={(e) => setSource(e.target.value)}>
            {REQUEST_SOURCES.map((s) => (
              <option key={s} value={s}>
                {REQUEST_SOURCE[s]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="notes">Notas (opcional)</Label>
          <Input
            id="notes"
            name="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Vienen 4, quieren paletas prestadas…"
            maxLength={500}
          />
        </div>
      </div>

      <div>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Cargar solicitud
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
