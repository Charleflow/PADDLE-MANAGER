import "server-only";
import { TZDate } from "@date-fns/tz";
import { addDays } from "@/features/agenda/calendar";
import { generateSlots } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getSchedule } from "@/features/bookings/server";
import {
  heatmap,
  perCourt,
  perDay,
  perMethod,
  summarize,
  topCustomers,
  type BookingRow,
  type OccupancyRow,
  type RevenueRow,
} from "./compute";

function local(iso: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    day: `${get("year")}-${get("month")}-${get("day")}`,
    weekday: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday")),
    time: `${get("hour")}:${get("minute")}`,
  };
}

export async function getStats(from: string, to: string) {
  const supabase = await createClient();
  const schedule = await getSchedule(supabase);
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = addDays(to, 1).split("-").map(Number);
  const rangeStart = new TZDate(y1, m1 - 1, d1, 0, 0, schedule.timeZone).toISOString();
  const rangeEnd = new TZDate(y2, m2 - 1, d2, 0, 0, schedule.timeZone).toISOString();

  const [occRes, revRes, bookRes] = await Promise.all([
    supabase.rpc("occupancy_stats", { p_from: from, p_to: to }),
    supabase.rpc("revenue_stats", { p_from: from, p_to: to }),
    supabase
      .from("bookings")
      .select("status, court_id, starts_at, price_cents, customer_id, customers(full_name)")
      .eq("kind", "reservation")
      .gte("starts_at", rangeStart)
      .lt("starts_at", rangeEnd)
      .limit(10000),
  ]);
  for (const r of [occRes, revRes, bookRes]) if (r.error) throw r.error;

  const occupancy = occRes.data as OccupancyRow[];
  const revenue = revRes.data as RevenueRow[];
  const bookings: BookingRow[] = bookRes.data!.map((b) => ({
    status: b.status,
    court_id: b.court_id,
    starts_at: b.starts_at,
    price_cents: b.price_cents,
    customer_id: b.customer_id,
    customer_name: b.customers?.full_name ?? null,
    ...local(b.starts_at, schedule.timeZone),
  }));

  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const times = generateSlots(from, schedule).map((s) => local(s.start.toISOString(), schedule.timeZone).time);
  const courtCount = new Set(occupancy.map((r) => r.court_id)).size;

  return {
    summary: summarize(occupancy, revenue, bookings),
    perDay: perDay(days, occupancy, revenue),
    perCourt: perCourt(occupancy, bookings),
    perMethod: perMethod(revenue),
    heatmap: heatmap(days, times, courtCount, bookings),
    times,
    topCustomers: topCustomers(bookings),
  };
}
