"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/features/auth/schemas";
import { requirePermission } from "@/lib/auth";
import { parseDbError } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";

const blockSchema = z.object({
  courtId: z.uuid(),
  startsAt: z.iso.datetime({ offset: true }),
  endsAt: z.iso.datetime({ offset: true }),
  reason: z.string().trim().max(120, "Máximo 120 caracteres").optional(),
});

export async function blockSlot(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("manageBookings");
  const parsed = blockSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, message: "Datos inválidos" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_block", {
    p_court_id: parsed.data.courtId,
    p_starts_at: parsed.data.startsAt,
    p_ends_at: parsed.data.endsAt,
    p_reason: parsed.data.reason || undefined,
  });
  if (error) return { message: parseDbError(error).message };

  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  return { ok: true, message: "Horario bloqueado" };
}

export async function unblockSlot(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("manageBookings");
  const id = z.uuid().safeParse(formData.get("bookingId"));
  if (!id.success) return { message: "Datos inválidos" };

  const supabase = await createClient();
  const { data: row } = await supabase.from("bookings").select("kind").eq("id", id.data).maybeSingle();
  if (row?.kind !== "block") return { message: "Eso no es un bloqueo" };

  const { error } = await supabase.rpc("cancel_booking", { p_booking_id: id.data, p_reason: "Desbloqueado desde la agenda" });
  if (error) return { message: parseDbError(error).message };

  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  return { ok: true, message: "Bloqueo quitado" };
}
