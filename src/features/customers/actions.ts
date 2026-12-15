"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/features/auth/schemas";
import { requirePermission } from "@/lib/auth";
import { parseDbError } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";
import { customerSchema } from "./schemas";

type Values = { fullName?: string; phone?: string; email?: string; notes?: string };

/** Incluye lo que se envió para no borrar el formulario cuando hay un error. */
export type CustomerFormState = FormState & { duplicateId?: string; values?: Values };

export async function saveCustomer(_prev: CustomerFormState, formData: FormData): Promise<CustomerFormState> {
  await requirePermission("operateFrontDesk");
  const raw = Object.fromEntries(formData);
  const text = (k: string) => (typeof raw[k] === "string" ? (raw[k] as string) : "");
  const values: Values = { fullName: text("fullName"), phone: text("phone"), email: text("email"), notes: text("notes") };
  const parsed = customerSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const d = parsed.data;
  const supabase = await createClient();

  // Un teléfono identifica a un cliente: si ya existe, se ofrece ir a su ficha.
  if (d.phone) {
    const { data: existing } = await supabase
      .from("customers")
      .select("id, full_name")
      .eq("phone_e164", d.phone)
      .neq("id", d.id ?? "00000000-0000-0000-0000-000000000000")
      .maybeSingle();
    if (existing) {
      return {
        fieldErrors: { phone: [`Ese teléfono ya es de ${existing.full_name}`] },
        duplicateId: existing.id,
        values,
      };
    }
  }

  const row = { full_name: d.fullName, phone_e164: d.phone, email: d.email, notes: d.notes };
  if (d.id) {
    const { error } = await supabase.from("customers").update(row).eq("id", d.id);
    if (error) return { message: parseDbError(error).message, values };
    revalidatePath(`/clientes/${d.id}`);
    revalidatePath("/clientes");
    return { ok: true, message: "Cliente guardado" };
  }

  const { data, error } = await supabase.from("customers").insert(row).select("id").single();
  if (error) return { message: parseDbError(error).message, values };
  revalidatePath("/clientes");
  redirect(`/clientes/${data.id}?nuevo=1`);
}
