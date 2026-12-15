import "server-only";
import { addDays } from "@/features/agenda/calendar";
import { createClient } from "@/lib/supabase/server";
import { TZDate } from "@date-fns/tz";
import { BUSINESS_TZ } from "@/lib/dates";

export const BOOKING_TABS = ["proximas", "pasadas", "canceladas", "bloqueos"] as const;
export type BookingTab = (typeof BOOKING_TABS)[number];
export const PAGE_SIZE = 40;

/** Inicio de un día (AAAA-MM-DD) en la hora del complejo, en ISO. */
function dayStart(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new TZDate(y, m - 1, d, 0, 0, BUSINESS_TZ).toISOString();
}

export async function listBookings(opts: { tab: BookingTab; courtId: string | null; date: string | null; page: number }) {
  const supabase = await createClient();
  const nowIso = new Date().toISOString();
  let q = supabase
    .from("bookings")
    .select(
      "id, kind, status, starts_at, ends_at, price_cents, block_reason, cancel_reason, court_id, courts(name), customers(id, full_name)",
      { count: "exact" },
    );

  switch (opts.tab) {
    case "proximas":
      q = q.eq("kind", "reservation").eq("status", "confirmed").gte("ends_at", nowIso).order("starts_at");
      break;
    case "pasadas":
      q = q.eq("kind", "reservation").neq("status", "cancelled").lt("ends_at", nowIso).order("starts_at", { ascending: false });
      break;
    case "canceladas":
      q = q.eq("kind", "reservation").eq("status", "cancelled").order("cancelled_at", { ascending: false });
      break;
    case "bloqueos":
      q = q.eq("kind", "block").eq("status", "confirmed").gte("ends_at", nowIso).order("starts_at");
      break;
  }
  if (opts.courtId) q = q.eq("court_id", opts.courtId);
  if (opts.date) {
    // Un "día" del complejo puede terminar pasada la medianoche: se toma el turno por su inicio.
    q = q.gte("starts_at", dayStart(opts.date)).lt("starts_at", dayStart(addDays(opts.date, 1)));
  }

  const from = opts.page * PAGE_SIZE;
  const { data, count, error } = await q.range(from, from + PAGE_SIZE - 1);
  if (error) throw error;

  const ids = data.filter((b) => b.kind === "reservation").map((b) => b.id);
  const paid = new Map<string, number>();
  if (ids.length) {
    const { data: bal, error: e2 } = await supabase.from("booking_balances").select("booking_id, paid_cents").in("booking_id", ids);
    if (e2) throw e2;
    bal.forEach((b) => b.booking_id && paid.set(b.booking_id, b.paid_cents ?? 0));
  }
  return { rows: data.map((b) => ({ ...b, paid_cents: paid.get(b.id) ?? 0 })), total: count ?? 0 };
}

export async function listActiveCourts() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("courts").select("id, name").order("sort_order").order("name");
  if (error) throw error;
  return data;
}

export async function getBooking(id: string) {
  const supabase = await createClient();
  const [bookingRes, eventsRes, balanceRes, paymentsRes] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        "id, kind, status, starts_at, ends_at, price_cents, notes, block_reason, cancel_reason, cancelled_at, created_at, court_id, request_id, deposit_retained, courts(name), customers(id, full_name, phone_e164)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("booking_events")
      .select("id, action, payload, created_at, profiles:actor_id(full_name)")
      .eq("booking_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("booking_balances").select("paid_cents, balance_cents").eq("booking_id", id).maybeSingle(),
    supabase
      .from("payments")
      .select("id, amount_cents, type, method, paid_at, notes, voided_at, void_reason, profiles:recorded_by(full_name)")
      .eq("booking_id", id)
      .order("paid_at"),
  ]);
  for (const r of [bookingRes, eventsRes, balanceRes, paymentsRes]) if (r.error) throw r.error;
  if (!bookingRes.data) return null;
  return {
    booking: bookingRes.data,
    events: eventsRes.data ?? [],
    paidCents: balanceRes.data?.paid_cents ?? 0,
    balanceCents: balanceRes.data?.balance_cents ?? null,
    payments: (paymentsRes.data ?? []).map(({ profiles, ...p }) => ({ ...p, recorder: profiles?.full_name ?? null })),
  };
}
