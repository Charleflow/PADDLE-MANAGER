"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/features/auth/schemas";
import { requirePermission } from "@/lib/auth";
import { generateSlots } from "@/lib/dates";
import { parseDbError } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";
import { attendanceSchema, blocksSchema, cancelSchema, editBookingSchema, manualBookingSchema } from "./schemas";
import { findSlot, getDayAvailability, getSchedule, resolveCustomer, type DayAvailability } from "./server";

function refresh(bookingId?: string) {
  revalidatePath("/reservas");
  if (bookingId) revalidatePath(`/reservas/${bookingId}`);
  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  revalidatePath("/clientes", "layout");
}

/** Para los formularios: qué está libre ese día y a qué precio. */
export async function loadDayAvailability(date: string, excludeBookingId?: string): Promise<DayAvailability | null> {
  await requirePermission("manageBookings");
  if (!z.iso.date().safeParse(date).success) return null;
  if (excludeBookingId && !z.uuid().safeParse(excludeBookingId).success) return null;
  return getDayAvailability(await createClient(), date, excludeBookingId);
}

export async function createManualBooking(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("manageBookings");
  const parsed = manualBookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const d = parsed.data;
  const supabase = await createClient();

  const found = findSlot(await getSchedule(supabase), d.date, d.start);
  if ("fieldErrors" in found) return found;
  const customer = await resolveCustomer(supabase, d);
  if (!("id" in customer)) return customer;

  const { data, error } = await supabase.rpc("create_booking", {
    p_court_id: d.courtId,
    p_customer_id: customer.id,
    p_starts_at: found.slot.start.toISOString(),
    p_ends_at: found.slot.end.toISOString(),
    p_price_cents: d.price ?? undefined,
    p_notes: d.notes ?? undefined,
  });
  if (error) return { message: parseDbError(error).message };

  refresh();
  redirect(`/reservas/${data.id}?creada=1`);
}

export async function updateBooking(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("manageBookings");
  const parsed = editBookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const d = parsed.data;
  const supabase = await createClient();

  // Se permite dejar el horario que ya tenía aunque haya empezado (para corregir precio o nota).
  const { data: current } = await supabase.from("bookings").select("starts_at").eq("id", d.bookingId).maybeSingle();
  const sameStart = current && new Date(current.starts_at).getTime() === new Date(d.start).getTime();
  const found = findSlot(await getSchedule(supabase), d.date, d.start, { allowPast: Boolean(sameStart) });
  if ("fieldErrors" in found) return found;

  const { error } = await supabase.rpc("update_booking", {
    p_booking_id: d.bookingId,
    p_court_id: d.courtId,
    p_starts_at: found.slot.start.toISOString(),
    p_ends_at: found.slot.end.toISOString(),
    p_price_cents: d.price as number,
    p_notes: d.notes ?? "",
  });
  if (error) return { message: parseDbError(error).message };

  refresh(d.bookingId);
  redirect(`/reservas/${d.bookingId}?guardada=1`);
}

export async function cancelBooking(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("manageBookings");
  const parsed = cancelSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_booking", {
    p_booking_id: parsed.data.bookingId,
    p_reason: parsed.data.reason ?? undefined,
  });
  if (error) return { message: parseDbError(error).message };

  refresh(parsed.data.bookingId);
  redirect(`/reservas/${parsed.data.bookingId}?cancelada=1`);
}

export async function setAttendance(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("operateFrontDesk");
  const parsed = attendanceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: "Datos inválidos" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_attendance", {
    p_booking_id: parsed.data.bookingId,
    p_status: parsed.data.status,
  });
  if (error) return { message: parseDbError(error).message };

  refresh(parsed.data.bookingId);
  return { ok: true, message: "Asistencia guardada" };
}

export async function createBlocks(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("manageBookings");
  const parsed = blocksSchema.safeParse({ ...Object.fromEntries(formData), courtIds: formData.getAll("courtIds") });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const d = parsed.data;
  const supabase = await createClient();

  // Los extremos tienen que coincidir con los turnos del día.
  const slots = generateSlots(d.date, await getSchedule(supabase));
  const from = new Date(d.from).getTime();
  const to = new Date(d.to).getTime();
  if (!slots.some((s) => s.start.getTime() === from)) return { fieldErrors: { from: ["Elegí un horario de inicio válido"] } };
  if (!slots.some((s) => s.end.getTime() === to)) return { fieldErrors: { to: ["Elegí un horario de fin válido"] } };
  if (to <= Date.now()) return { fieldErrors: { to: ["Ese horario ya pasó"] } };

  const { error } = await supabase.rpc("create_blocks", {
    p_court_ids: d.courtIds,
    p_starts_at: d.from,
    p_ends_at: d.to,
    p_reason: d.reason ?? undefined,
  });
  if (error) return { message: parseDbError(error).message };

  refresh();
  redirect(`/agenda?vista=dia&fecha=${d.date}`);
}
