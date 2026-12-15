"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/features/auth/schemas";
import { saveCourt } from "./actions";

type Court = { id: string; name: string; sort_order: number; active: boolean };

export function CourtForm({ court, nextOrder }: { court?: Court; nextOrder?: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCourt, {});
  const key = court?.id ?? "new";

  return (
    <form action={action} className="grid gap-4">
      {court && <input type="hidden" name="id" value={court.id} />}
      <div className="grid gap-4 sm:grid-cols-[1fr_7rem_auto] sm:items-end">
        <FormField
          id={`name-${key}`}
          label="Nombre"
          name="name"
          defaultValue={court?.name ?? ""}
          placeholder="Cancha 3"
          required
          errors={state.fieldErrors?.name}
        />
        <FormField
          id={`order-${key}`}
          label="Orden"
          name="sortOrder"
          type="number"
          min={0}
          max={99}
          defaultValue={court?.sort_order ?? nextOrder ?? 0}
          errors={state.fieldErrors?.sortOrder}
        />
        <label className="flex h-10 items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={court?.active ?? true} className="accent-primary size-4" />
          En servicio
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={court ? "outline" : "default"} disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {court ? "Guardar" : "Agregar cancha"}
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
