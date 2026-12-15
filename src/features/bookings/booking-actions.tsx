"use client";

import { useActionState, useState } from "react";
import { Ban, Check, Loader2, UserX } from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FormState } from "@/features/auth/schemas";
import { cancelBooking, setAttendance } from "./actions";

export function CancelBookingForm({ bookingId, isBlock }: { bookingId: string; isBlock: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(cancelBooking, {});
  if (!open) {
    return (
      <Button variant="outline" className="text-destructive" onClick={() => setOpen(true)}>
        <Ban /> {isBlock ? "Quitar bloqueo" : "Cancelar reserva"}
      </Button>
    );
  }
  return (
    <form action={action} className="border-destructive/30 bg-destructive/5 grid gap-3 rounded-lg border p-4">
      <input type="hidden" name="bookingId" value={bookingId} />
      <div className="grid gap-2">
        <Label htmlFor="reason">Motivo {isBlock ? "(opcional)" : "(queda en el historial del cliente)"}</Label>
        <Input
          id="reason"
          name="reason"
          maxLength={200}
          placeholder={isBlock ? "Terminó el mantenimiento" : "Avisó que no viene"}
          autoFocus
        />
      </div>
      <p className="text-muted-foreground text-sm">
        {isBlock
          ? "El horario vuelve a quedar libre."
          : "El turno queda libre y la reserva se guarda como cancelada. Si había seña, la devolución se registra en Pagos."}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {isBlock ? "Quitar bloqueo" : "Cancelar reserva"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
          Volver
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

const OPTIONS = [
  { status: "completed", label: "Jugaron", icon: Check },
  { status: "no_show", label: "No vinieron", icon: UserX },
  { status: "confirmed", label: "Sin marcar", icon: null },
] as const;

export function AttendanceButtons({ bookingId, status }: { bookingId: string; status: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setAttendance, {});
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="bookingId" value={bookingId} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Asistencia">
        {OPTIONS.map((o) => (
          <Button
            key={o.status}
            type="submit"
            name="status"
            value={o.status}
            size="sm"
            variant={status === o.status ? "default" : "outline"}
            aria-pressed={status === o.status}
            disabled={pending}
          >
            {o.icon && <o.icon />} {o.label}
          </Button>
        ))}
      </div>
      {state.message && !state.ok && <FormMessage state={state} />}
    </form>
  );
}
