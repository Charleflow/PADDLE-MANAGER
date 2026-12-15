"use client";

import { useActionState, useState } from "react";
import { Clock, Loader2 } from "lucide-react";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/features/auth/schemas";
import { formatSlot, generateSlots } from "@/lib/dates";
import { saveSchedule } from "./actions";
import { minutesOf } from "./schemas";

type Schedule = { openTime: string; closeTime: string; slotMinutes: number; requestExpiryHours: number | null };

/** Turnos que resultan de un horario, o null si los datos todavía no son válidos. */
function preview(s: Schedule) {
  try {
    const slots = generateSlots("2030-01-07", s);
    const open = minutesOf(s.openTime);
    let close = minutesOf(s.closeTime);
    if (close <= open) close += 24 * 60;
    const leftover = close - open - slots.length * s.slotMinutes;
    return { slots, leftover };
  } catch {
    return null;
  }
}

export function ScheduleForm({ initial }: { initial: Schedule }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSchedule, {});
  const [draft, setDraft] = useState(initial);
  const result = preview(draft);

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <div className="grid content-start gap-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField
            label="Abre"
            name="openTime"
            type="time"
            step={1800}
            required
            value={draft.openTime}
            onChange={(e) => setDraft({ ...draft, openTime: e.target.value })}
            errors={state.fieldErrors?.openTime}
          />
          <FormField
            label="Cierra"
            name="closeTime"
            type="time"
            step={1800}
            required
            value={draft.closeTime}
            onChange={(e) => setDraft({ ...draft, closeTime: e.target.value })}
            errors={state.fieldErrors?.closeTime}
          />
          <FormField
            label="Duración del turno (min)"
            name="slotMinutes"
            type="number"
            min={30}
            max={240}
            step={15}
            required
            value={draft.slotMinutes}
            onChange={(e) => setDraft({ ...draft, slotMinutes: Number(e.target.value) })}
            errors={state.fieldErrors?.slotMinutes}
          />
        </div>
        <p className="text-muted-foreground text-sm">
          Si el cierre es igual o anterior a la apertura, se entiende que es al día siguiente: 00:00 es medianoche.
        </p>
        <FormField
          label="Vencer solicitudes sin respuesta después de (horas)"
          name="requestExpiryHours"
          type="number"
          min={1}
          max={168}
          placeholder="Vacío = no vencen solas"
          defaultValue={initial.requestExpiryHours ?? ""}
          errors={state.fieldErrors?.requestExpiryHours}
        />
        <FormMessage state={state} />
        <Button type="submit" disabled={pending} className="w-fit">
          {pending && <Loader2 className="animate-spin" />}
          Guardar horario
        </Button>
      </div>

      <aside className="bg-muted/40 rounded-lg border p-4">
        <p className="mb-3 flex items-center gap-2 text-sm font-medium">
          <Clock className="text-primary size-4" /> Turnos de cada cancha
        </p>
        {result && result.slots.length > 0 ? (
          <>
            <ul className="grid gap-1.5 text-sm tabular-nums">
              {result.slots.map((slot) => (
                <li key={slot.start.toISOString()} className="bg-card rounded-md border px-3 py-1.5">
                  {formatSlot(slot)}
                </li>
              ))}
            </ul>
            <p className="text-muted-foreground mt-3 text-xs">
              {result.slots.length} turnos por cancha
              {result.leftover > 0 && ` · quedan ${result.leftover} minutos sin turno al final`}
            </p>
          </>
        ) : (
          <p className="text-muted-foreground text-sm">Con estos datos no entra ningún turno.</p>
        )}
      </aside>
    </form>
  );
}
