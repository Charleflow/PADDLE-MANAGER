"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/features/auth/schemas";
import { requirePermission } from "@/lib/auth";
import { parseDbError } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";
import { findSlot, getSchedule, resolveCustomer } from "@/features/bookings/server";
import { approveSchema, newRequestSchema, rejectSchema } from "./schemas";

function refresh() {
  revalidatePath("/solicitudes");
  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  revalidatePath("/clientes", "layout");
}

export async function createRequest(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requirePermission("operateFrontDesk");
  const parsed = newRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const d = parsed.data;
  const supabase = await createClient();

  // El horario tiene que ser uno de los turnos de ese día.
  const found = findSlot(await getSchedule(supabase), d.date, d.start);
  if ("fieldErrors" in found) return found;
  const { slot } = found;

  const customer = await resolveCustomer(supabase, d);
  if (!("id" in customer)) return customer;
  const customerId = customer.id;

  const { data: created, error } = await supabase
    .from("booking_requests")
    .insert({
      customer_id: customerId,
      court_id: d.courtId,
      starts_at: slot.start.toISOString(),
      ends_at: slot.end.toISOString(),
      source: d.source,
      notes: d.notes,
    })
    .select("id")
    .single();
  if (error) return { message: parseDbError(error).message };

  // Si salió de un mensaje de WhatsApp, queda atendido y vinculado.
  if (d.messageId) {
    await supabase
      .from("whatsapp_messages")
      .update({ status: "handled", request_id: created.id, customer_id: customerId })
      .eq("id", d.messageId);
  }

  refresh();
  redirect("/solicitudes?cargada=1");
}

export async function approveRequest(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requirePermission("decideRequests");
  const parsed = approveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const d = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_request", {
    p_request_id: d.requestId,
    p_court_id: d.courtId,
    p_price_cents: d.price ?? undefined,
    p_notes: d.notes ?? undefined,
  });
  if (error) return { message: parseDbError(error).message };

  refresh();
  redirect(`/solicitudes?resuelta=${d.requestId}`);
}

export async function rejectRequest(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requirePermission("decideRequests");
  const parsed = rejectSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_request", {
    p_request_id: parsed.data.requestId,
    p_reason: parsed.data.reason ?? undefined,
  });
  if (error) return { message: parseDbError(error).message };

  refresh();
  redirect(`/solicitudes?resuelta=${parsed.data.requestId}`);
}
