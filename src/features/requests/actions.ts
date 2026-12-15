"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/features/auth/schemas";
import { requirePermission } from "@/lib/auth";
import { generateSlots } from "@/lib/dates";
import { parseDbError } from "@/lib/db-errors";
import { normalizePhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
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
  const { data: s, error: sErr } = await supabase
    .from("club_settings")
    .select("time_zone, open_time, close_time, slot_minutes")
    .eq("id", 1)
    .single();
  if (sErr) return { message: parseDbError(sErr).message };
  const slot = generateSlots(d.date, {
    openTime: s.open_time.slice(0, 5),
    closeTime: s.close_time.slice(0, 5),
    slotMinutes: s.slot_minutes,
    timeZone: s.time_zone,
  }).find((x) => x.start.getTime() === new Date(d.start).getTime());
  if (!slot)
    return {
      fieldErrors: { start: ["Ese horario no es un turno de ese día"] },
    };
  if (slot.start.getTime() <= Date.now())
    return { fieldErrors: { start: ["Ese turno ya empezó"] } };

  // Cliente: el elegido, el que ya tiene ese teléfono, o uno nuevo.
  let customerId = d.customerId;
  if (!customerId) {
    const phone = d.phone ? normalizePhone(d.phone) : null;
    if (d.phone && !phone)
      return {
        fieldErrors: { phone: ["Teléfono inválido. Ejemplo: 388 412-3456"] },
      };
    if (phone) {
      const { data: existing } = await supabase
        .from("customers")
        .select("id")
        .eq("phone_e164", phone)
        .maybeSingle();
      customerId = existing?.id ?? null;
    }
    if (!customerId) {
      if (!d.fullName || d.fullName.length < 2) {
        return {
          fieldErrors: {
            fullName: [
              phone
                ? "Ese teléfono no es de ningún cliente: poné su nombre"
                : "Poné el nombre o el teléfono del cliente",
            ],
          },
        };
      }
      const { data, error } = await supabase
        .from("customers")
        .insert({ full_name: d.fullName!, phone_e164: phone })
        .select("id")
        .single();
      if (error) return { message: parseDbError(error).message };
      customerId = data.id;
    }
  }

  const { error } = await supabase.from("booking_requests").insert({
    customer_id: customerId,
    court_id: d.courtId,
    starts_at: slot.start.toISOString(),
    ends_at: slot.end.toISOString(),
    source: d.source,
    notes: d.notes,
  });
  if (error) return { message: parseDbError(error).message };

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
