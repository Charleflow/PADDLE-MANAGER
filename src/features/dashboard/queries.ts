import "server-only";
import { createClient } from "@/lib/supabase/server";
import { generateSlots, todayInBusinessTz } from "@/lib/dates";

export type TodayItem = {
  id: string;
  kind: "reservation" | "block";
  startsAt: string;
  endsAt: string;
  courtName: string;
  label: string;
};

/** Resumen del día de operación actual (según el horario del complejo). */
export async function getTodaySummary() {
  const supabase = await createClient();
  const { data: settings, error: settingsError } = await supabase
    .from("club_settings")
    .select("time_zone, open_time, close_time, slot_minutes")
    .eq("id", 1)
    .single();
  if (settingsError) throw settingsError;

  const day = todayInBusinessTz();
  const slots = generateSlots(day, {
    openTime: settings.open_time.slice(0, 5),
    closeTime: settings.close_time.slice(0, 5),
    slotMinutes: settings.slot_minutes,
    timeZone: settings.time_zone,
  });
  const from = slots[0]?.start.toISOString();
  const to = slots.at(-1)?.end.toISOString();

  const [bookingsRes, pendingRes, courtsRes] = await Promise.all([
    from && to
      ? supabase
          .from("bookings")
          .select("id, kind, starts_at, ends_at, block_reason, courts(name), customers(full_name)")
          .neq("status", "cancelled")
          .lt("starts_at", to)
          .gt("ends_at", from)
          .order("starts_at")
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("booking_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .gt("starts_at", new Date().toISOString()),
    supabase.from("courts").select("id", { count: "exact", head: true }).eq("active", true),
  ]);
  if (bookingsRes.error) throw bookingsRes.error;

  const items: TodayItem[] = (bookingsRes.data ?? []).map((b) => ({
    id: b.id,
    kind: b.kind,
    startsAt: b.starts_at,
    endsAt: b.ends_at,
    courtName: b.courts?.name ?? "",
    label: b.kind === "block" ? `Bloqueado${b.block_reason ? `: ${b.block_reason}` : ""}` : (b.customers?.full_name ?? ""),
  }));

  const reservations = items.filter((i) => i.kind === "reservation").length;
  const blocks = items.filter((i) => i.kind === "block").length;
  const totalSlots = slots.length * (courtsRes.count ?? 0);

  return {
    day: slots[0]?.start ?? new Date(),
    items,
    reservations,
    freeSlots: Math.max(totalSlots - reservations - blocks, 0),
    pendingRequests: pendingRes.count ?? 0,
  };
}
