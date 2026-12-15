"use client";

import { useActionState, useMemo, useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/features/auth/schemas";
import { formatTime, generateSlots, type ScheduleConfig } from "@/lib/dates";
import { createBlocks } from "./actions";

function FieldError({ errors }: { errors?: string[] }) {
  return errors?.length ? <p className="text-destructive text-sm">{errors[0]}</p> : null;
}

export function BlocksForm({
  schedule,
  courts,
  today,
  now,
}: {
  schedule: ScheduleConfig;
  courts: { id: string; name: string }[];
  today: string;
  now: number;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createBlocks, {});
  const [date, setDate] = useState(today);
  const [selected, setSelected] = useState<string[]>(courts.map((c) => c.id));
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const errors = state.fieldErrors ?? {};

  const slots = useMemo(
    () => (/^\d{4}-\d{2}-\d{2}$/.test(date) ? generateSlots(date, schedule).filter((s) => s.end.getTime() > now) : []),
    [date, schedule, now],
  );
  const fromValid = slots.some((s) => s.start.toISOString() === from);
  const ends = slots.filter((s) => fromValid && s.end.getTime() > new Date(from).getTime());
  const toValid = ends.some((s) => s.end.toISOString() === to);

  return (
    <form action={action} className="grid gap-6">
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-semibold">Canchas</legend>
        <div className="flex flex-wrap gap-4">
          {courts.map((c) => (
            <label key={c.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="courtIds"
                value={c.id}
                checked={selected.includes(c.id)}
                onChange={(e) =>
                  setSelected((prev) => (e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)))
                }
                className="accent-primary size-4"
              />
              {c.name}
            </label>
          ))}
        </div>
        <FieldError errors={errors.courtIds} />
      </fieldset>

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
              setFrom("");
              setTo("");
            }}
          />
          <FieldError errors={errors.date} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="from">Desde</Label>
          <NativeSelect
            id="from"
            name="from"
            value={fromValid ? from : ""}
            onChange={(e) => {
              setFrom(e.target.value);
              const first = slots.find((s) => s.start.toISOString() === e.target.value);
              setTo(first ? first.end.toISOString() : "");
            }}
          >
            <option value="" disabled>
              {slots.length ? "Elegí" : "No quedan turnos"}
            </option>
            {slots.map((s) => (
              <option key={s.start.toISOString()} value={s.start.toISOString()}>
                {formatTime(s.start)}
              </option>
            ))}
          </NativeSelect>
          <FieldError errors={errors.from} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="to">Hasta</Label>
          <NativeSelect id="to" name="to" value={toValid ? to : ""} onChange={(e) => setTo(e.target.value)} disabled={!fromValid}>
            <option value="" disabled>
              Elegí
            </option>
            {ends.map((s) => (
              <option key={s.end.toISOString()} value={s.end.toISOString()}>
                {formatTime(s.end)}
              </option>
            ))}
          </NativeSelect>
          <FieldError errors={errors.to} />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="reason">Motivo</Label>
        <Input
          id="reason"
          name="reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={120}
          placeholder="Torneo, mantenimiento, clases…"
        />
      </div>

      <div>
        <Button type="submit" disabled={pending || !fromValid || !toValid || selected.length === 0}>
          {pending ? <Loader2 className="animate-spin" /> : <Lock />}
          Bloquear
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
