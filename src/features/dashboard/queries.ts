import "server-only";
import { createClient } from "@/lib/supabase/server";
import { TZDate } from "@date-fns/tz";
import { BUSINESS_TZ, generateSlots, todayInBusinessTz } from "@/lib/dates";

export type TodayItem = {
  id: string;
  kind: "reservation" | "block";
  startsAt: string;
  endsAt: string;
  courtName: string;
  label: string;
  status: string;
  dueCents: number | null;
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
          .select("id, kind, status, starts_at, ends_at, price_cents, block_reason, courts(name), customers(full_name)")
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

  const ids = (bookingsRes.data ?? []).filter((b) => b.kind === "reservation").map((b) => b.id);
  const paid = new Map<string, number>();
  if (ids.length) {
    const { data, error } = await supabase.from("booking_balances").select("booking_id, paid_cents").in("booking_id", ids);
    if (error) throw error;
    data.forEach((r) => r.booking_id && paid.set(r.booking_id, r.paid_cents ?? 0));
  }

  const items: TodayItem[] = (bookingsRes.data ?? []).map((b) => ({
    id: b.id,
    kind: b.kind,
    startsAt: b.starts_at,
    endsAt: b.ends_at,
    courtName: b.courts?.name ?? "",
    label: b.kind === "block" ? `Bloqueado${b.block_reason ? `: ${b.block_reason}` : ""}` : (b.customers?.full_name ?? ""),
    status: b.status,
    dueCents: b.kind === "reservation" && b.price_cents !== null ? b.price_cents - (paid.get(b.id) ?? 0) : null,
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

/** Lo que conviene atender hoy: cobros, devoluciones y asistencia sin marcar. */
export async function getAttention() {
  const supabase = await createClient();
  const now = new Date();
  const today = todayInBusinessTz(now);
  const [y, m, d] = today.split("-").map(Number);
  const startOfToday = new TZDate(y, m - 1, d, 0, 0, BUSINESS_TZ).toISOString();
  const in24h = new Date(now.getTime() + 86_400_000).toISOString();

  const [dueRes, refundRes, unmarkedRes, soonRes, cashRes] = await Promise.all([
    supabase
      .from("booking_balances")
      .select("balance_cents")
      .in("status", ["confirmed", "completed"])
      .gt("balance_cents", 0)
      .lt("starts_at", now.toISOString()),
    supabase.from("booking_balances").select("balance_cents").eq("status", "cancelled").lt("balance_cents", 0),
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("kind", "reservation")
      .eq("status", "confirmed")
      .lt("ends_at", now.toISOString())
      .gte("starts_at", new Date(now.getTime() - 7 * 86_400_000).toISOString()),
    supabase
      .from("booking_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .gt("starts_at", now.toISOString())
      .lt("starts_at", in24h),
    supabase.from("payments").select("amount_cents, type").is("voided_at", null).gte("paid_at", startOfToday),
  ]);
  for (const r of [dueRes, refundRes, unmarkedRes, soonRes, cashRes]) if (r.error) throw r.error;

  return {
    dueCount: dueRes.data!.length,
    dueCents: dueRes.data!.reduce((s, r) => s + (r.balance_cents ?? 0), 0),
    refundCount: refundRes.data!.length,
    refundCents: refundRes.data!.reduce((s, r) => s - (r.balance_cents ?? 0), 0),
    unmarked: unmarkedRes.count ?? 0,
    requestsSoon: soonRes.count ?? 0,
    cashTodayCents: cashRes.data!.reduce((s, p) => s + (p.type === "refund" ? -p.amount_cents : p.amount_cents), 0),
  };
}
