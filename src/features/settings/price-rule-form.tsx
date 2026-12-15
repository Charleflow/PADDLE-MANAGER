"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/features/auth/schemas";
import { savePriceRule } from "./actions";
import { WEEKDAY_ORDER, WEEKDAYS } from "./schemas";

export type PriceRuleInput = {
  id: string;
  label: string | null;
  court_id: string | null;
  weekday: number | null;
  from_time: string;
  to_time: string;
  amount_cents: number;
  active: boolean;
};

function centsToInput(cents: number) {
  const units = Math.trunc(cents / 100);
  const rest = cents % 100;
  return `${units.toLocaleString("es-AR")}${rest ? `,${String(rest).padStart(2, "0")}` : ""}`;
}

export function PriceRuleForm({
  rule,
  courts,
}: {
  rule?: PriceRuleInput;
  courts: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePriceRule, {});
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="grid gap-4" key={rule?.id ?? "new"}>
      {rule && <input type="hidden" name="id" value={rule.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Nombre (opcional)"
          name="label"
          placeholder="Noche, Fin de semana…"
          defaultValue={rule?.label ?? ""}
          errors={e.label}
        />
        <FormField
          label="Precio del turno ($)"
          name="amount"
          inputMode="decimal"
          placeholder="30.000"
          required
          defaultValue={rule ? centsToInput(rule.amount_cents) : ""}
          errors={e.amount}
        />
        <div className="grid gap-2">
          <Label htmlFor="weekday">Día</Label>
          <NativeSelect id="weekday" name="weekday" defaultValue={rule?.weekday ?? ""}>
            <option value="">Todos los días</option>
            {WEEKDAY_ORDER.map((d) => (
              <option key={d} value={d}>
                {WEEKDAYS[d]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="courtId">Cancha</Label>
          <NativeSelect id="courtId" name="courtId" defaultValue={rule?.court_id ?? ""}>
            <option value="">Todas las canchas</option>
            {courts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <FormField
          label="Turnos que empiezan desde"
          name="fromTime"
          type="time"
          step={1800}
          required
          defaultValue={rule?.from_time.slice(0, 5) ?? "14:00"}
          errors={e.fromTime}
        />
        <FormField
          label="Hasta (sin incluir)"
          name="toTime"
          type="time"
          step={1800}
          required
          defaultValue={rule?.to_time.slice(0, 5) ?? "00:00"}
          errors={e.toTime}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={rule?.active ?? true} className="accent-primary size-4" />
        Activo
      </label>
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {rule ? "Guardar cambios" : "Agregar precio"}
        </Button>
        {rule && (
          <Button asChild variant="ghost">
            <Link href="/configuracion/precios">Cancelar</Link>
          </Button>
        )}
      </div>
    </form>
  );
}
