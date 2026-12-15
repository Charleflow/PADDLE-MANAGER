"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/features/auth/schemas";
import { requirePermission } from "@/lib/auth";
import { parseDbError } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";
import { courtSchema, priceRuleSchema, scheduleSchema } from "./schemas";

function revalidateSettings() {
  revalidatePath("/configuracion", "layout");
  revalidatePath("/dashboard");
}

export async function saveCourt(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("manageSettings");
  const parsed = courtSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const row = { name: parsed.data.name, sort_order: parsed.data.sortOrder, active: parsed.data.active };
  const { error } = parsed.data.id
    ? await supabase.from("courts").update(row).eq("id", parsed.data.id)
    : await supabase.from("courts").insert(row);

  if (error) {
    if (error.code === "23505") return { fieldErrors: { name: ["Ya hay una cancha con ese nombre"] } };
    return { message: parseDbError(error).message };
  }
  revalidateSettings();
  return { ok: true, message: parsed.data.id ? "Cancha guardada" : "Cancha agregada" };
}

export async function saveSchedule(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("manageSettings");
  const parsed = scheduleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase
    .from("club_settings")
    .update({
      open_time: parsed.data.openTime,
      close_time: parsed.data.closeTime,
      slot_minutes: parsed.data.slotMinutes,
      request_expiry_hours: parsed.data.requestExpiryHours,
    })
    .eq("id", 1);

  if (error) return { message: parseDbError(error).message };
  revalidateSettings();
  return { ok: true, message: "Horario guardado. Las reservas existentes no cambian." };
}

export async function savePriceRule(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("manageSettings");
  const parsed = priceRuleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const d = parsed.data;
  const row = {
    label: d.label,
    court_id: d.courtId,
    weekday: d.weekday,
    from_time: d.fromTime,
    to_time: d.toTime,
    amount_cents: d.amount,
    active: d.active,
  };
  const supabase = await createClient();
  const { error } = d.id
    ? await supabase.from("price_rules").update(row).eq("id", d.id)
    : await supabase.from("price_rules").insert(row);

  if (error) return { message: parseDbError(error).message };
  revalidateSettings();
  return { ok: true, message: d.id ? "Precio actualizado" : "Precio agregado" };
}

export async function deletePriceRule(formData: FormData) {
  await requirePermission("manageSettings");
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  await supabase.from("price_rules").delete().eq("id", id.data);
  revalidateSettings();
}
