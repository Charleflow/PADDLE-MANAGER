"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/features/auth/schemas";
import { requirePermission } from "@/lib/auth";
import { parseDbError } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";
import { paymentSchema, retainSchema, voidSchema } from "./schemas";

function refresh(bookingId: string) {
  revalidatePath(`/reservas/${bookingId}`);
  revalidatePath("/reservas");
  revalidatePath("/pagos");
  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  revalidatePath("/clientes", "layout");
}

export async function recordPayment(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("operateFrontDesk");
  const parsed = paymentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const d = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_payment", {
    p_booking_id: d.bookingId,
    p_amount_cents: d.amount,
    p_type: d.type,
    p_method: d.method,
    p_notes: d.notes ?? undefined,
  });
  if (error) return { message: parseDbError(error).message };

  refresh(d.bookingId);
  return { ok: true, message: d.type === "refund" ? "Devolución registrada" : "Pago registrado" };
}

export async function voidPayment(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("voidPayments");
  const parsed = voidSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: "Datos inválidos" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("void_payment", {
    p_payment_id: parsed.data.paymentId,
    p_reason: parsed.data.reason ?? undefined,
  });
  if (error) return { message: parseDbError(error).message };

  refresh(parsed.data.bookingId);
  return { ok: true, message: "Pago anulado" };
}

export async function setDepositRetained(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("manageBookings");
  const parsed = retainSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: "Datos inválidos" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_deposit_retained", {
    p_booking_id: parsed.data.bookingId,
    p_retained: parsed.data.retained,
  });
  if (error) return { message: parseDbError(error).message };

  refresh(parsed.data.bookingId);
  return { ok: true, message: parsed.data.retained ? "La seña queda para el complejo" : "La seña vuelve a figurar a devolver" };
}
