"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { saveCustomer, type CustomerFormState } from "./actions";

type Customer = {
  id: string | null;
  full_name: string | null;
  phone_e164: string | null;
  email: string | null;
  notes: string | null;
};

export function CustomerForm({ customer }: { customer?: Customer }) {
  const [state, action, pending] = useActionState<CustomerFormState, FormData>(saveCustomer, {});
  const v = state.values;

  return (
    <form action={action} className="grid gap-4">
      {customer?.id && <input type="hidden" name="id" value={customer.id} />}
      <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
        <FormField
          label="Nombre y apellido"
          name="fullName"
          defaultValue={v?.fullName ?? customer?.full_name ?? ""}
          placeholder="Martina López"
          autoComplete="off"
          required
          errors={state.fieldErrors?.fullName}
        />
        <div className="grid gap-2">
          <FormField
            label="Teléfono (WhatsApp)"
            name="phone"
            type="tel"
            inputMode="tel"
            defaultValue={v?.phone ?? customer?.phone_e164 ?? ""}
            placeholder="388 412-3456"
            errors={state.fieldErrors?.phone}
          />
          {state.duplicateId ? (
            <Link href={`/clientes/${state.duplicateId}`} className="text-primary text-sm underline underline-offset-4">
              Ver ese cliente
            </Link>
          ) : (
            <p className="text-muted-foreground text-xs">Con o sin 0 y 15. Se guarda en formato internacional para WhatsApp.</p>
          )}
        </div>
        <FormField
          label="Email (opcional)"
          name="email"
          type="email"
          defaultValue={v?.email ?? customer?.email ?? ""}
          errors={state.fieldErrors?.email}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="notes">Notas (opcional)</Label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={500}
          defaultValue={v?.notes ?? customer?.notes ?? ""}
          placeholder="Juega los martes, prefiere Cancha 2…"
          className="border-input placeholder:text-muted-foreground focus-visible:ring-ring/50 focus-visible:border-ring rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-[3px]"
        />
      </div>
      <div>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {customer?.id ? "Guardar cambios" : "Crear cliente"}
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
