import "server-only";
import { generateSlots } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { addDays } from "./calendar";
import {
  buildCells,
  type AgendaBooking,
  type AgendaCell,
  type AgendaCourt,
  type AgendaRequest,
  type AgendaSlot,
} from "./grid";

export type AgendaDay = { date: string; slots: AgendaSlot[]; cells: AgendaCell[][] };

export type AgendaData = {
  courts: AgendaCourt[];
  days: AgendaDay[];
  timeZone: string;
};

function localKey(iso: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return `${dow}|${get("hour")}:${get("minute")}`;
}

/** Todo lo que la agenda necesita para los días [from, to] (AAAA-MM-DD, hora del complejo). */
export async function getAgendaData(from: string, to: string): Promise<AgendaData> {
  const supabase = await createClient();
  const [settingsRes, courtsRes, pricesRes] = await Promise.all([
    supabase.from("club_settings").select("time_zone, open_time, close_time, slot_minutes").eq("id", 1).single(),
    supabase.from("courts").select("id, name").eq("active", true).order("sort_order").order("name"),
    supabase.rpc("price_matrix"),
  ]);
  if (settingsRes.error) throw settingsRes.error;
  if (courtsRes.error) throw courtsRes.error;
  if (pricesRes.error) throw pricesRes.error;

  const s = settingsRes.data;
  const schedule = {
    openTime: s.open_time.slice(0, 5),
    closeTime: s.close_time.slice(0, 5),
    slotMinutes: s.slot_minutes,
    timeZone: s.time_zone,
  };

  const dates: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
  const slotsByDay = dates.map((date) => ({
    date,
    slots: generateSlots(date, schedule).map((x) => ({ start: x.start.toISOString(), end: x.end.toISOString() })),
  }));
  const rangeStart = slotsByDay[0]?.slots[0]?.start;
  const rangeEnd = slotsByDay.at(-1)?.slots.at(-1)?.end;
  if (!rangeStart || !rangeEnd) return { courts: courtsRes.data, days: [], timeZone: s.time_zone };

  const [bookingsRes, requestsRes] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        "id, court_id, kind, status, starts_at, ends_at, price_cents, notes, block_reason, customer_id, customers(full_name, phone_e164)",
      )
      .neq("status", "cancelled")
      .lt("starts_at", rangeEnd)
      .gt("ends_at", rangeStart),
    supabase
      .from("booking_requests")
      .select("id, court_id, starts_at, ends_at, customers(full_name)")
      .eq("status", "pending")
      .lt("starts_at", rangeEnd)
      .gt("ends_at", rangeStart),
  ]);
  if (bookingsRes.error) throw bookingsRes.error;
  if (requestsRes.error) throw requestsRes.error;

  const reservationIds = bookingsRes.data.filter((b) => b.kind === "reservation").map((b) => b.id);
  const paid = new Map<string, number>();
  if (reservationIds.length) {
    const { data, error } = await supabase
      .from("booking_balances")
      .select("booking_id, paid_cents")
      .in("booking_id", reservationIds);
    if (error) throw error;
    data.forEach((row) => row.booking_id && paid.set(row.booking_id, row.paid_cents ?? 0));
  }

  const bookings: AgendaBooking[] = bookingsRes.data.map((b) => ({
    id: b.id,
    courtId: b.court_id,
    kind: b.kind,
    status: b.status,
    startsAt: b.starts_at,
    endsAt: b.ends_at,
    customerId: b.customer_id,
    customerName: b.customers?.full_name ?? null,
    customerPhone: b.customers?.phone_e164 ?? null,
    priceCents: b.price_cents,
    paidCents: paid.get(b.id) ?? null,
    notes: b.notes,
    blockReason: b.block_reason,
  }));
  const requests: AgendaRequest[] = requestsRes.data.map((r) => ({
    id: r.id,
    courtId: r.court_id,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    customerName: r.customers?.full_name ?? "",
  }));

  const priceIndex = new Map(
    pricesRes.data.map((p) => [`${p.court_id}|${p.weekday}|${p.start_time.slice(0, 5)}`, p.amount_cents]),
  );
  const priceOf = (courtId: string, slot: AgendaSlot) => {
    const [dow, time] = localKey(slot.start, s.time_zone).split("|");
    return priceIndex.get(`${courtId}|${dow}|${time}`) ?? null;
  };

  const now = new Date();
  return {
    courts: courtsRes.data,
    timeZone: s.time_zone,
    days: slotsByDay.map(({ date, slots }) => ({
      date,
      slots,
      cells: buildCells({ slots, courts: courtsRes.data, bookings, requests, priceOf, now }),
    })),
  };
}
