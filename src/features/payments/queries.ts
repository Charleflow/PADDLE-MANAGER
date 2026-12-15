import "server-only";
import { TZDate } from "@date-fns/tz";
import { addDays } from "@/features/agenda/calendar";
import { BUSINESS_TZ } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { PAYMENT_METHODS } from "./schemas";

function dayStart(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new TZDate(y, m - 1, d, 0, 0, BUSINESS_TZ).toISOString();
}

/** Pagos registrados en un día (calendario de Jujuy) y totales por medio. */
export async function getCashDay(date: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payments")
    .select(
      "id, amount_cents, type, method, paid_at, notes, voided_at, void_reason, booking_id, profiles:recorded_by(full_name), bookings(starts_at, courts(name), customers(full_name))",
    )
    .gte("paid_at", dayStart(date))
    .lt("paid_at", dayStart(addDays(date, 1)))
    .order("paid_at");
  if (error) throw error;

  const byMethod = PAYMENT_METHODS.map((method) => {
    const rows = data.filter((p) => p.method === method && !p.voided_at);
    const income = rows.filter((p) => p.type !== "refund").reduce((s, p) => s + p.amount_cents, 0);
    const refunds = rows.filter((p) => p.type === "refund").reduce((s, p) => s + p.amount_cents, 0);
    return { method, income, refunds, net: income - refunds, count: rows.length };
  }).filter((m) => m.count > 0);

  const income = byMethod.reduce((s, m) => s + m.income, 0);
  const refunds = byMethod.reduce((s, m) => s + m.refunds, 0);
  return { payments: data, byMethod, totals: { income, refunds, net: income - refunds } };
}

/**
 * Lo pendiente: reservas que ya empezaron o son de hoy y deben plata, y
 * canceladas con plata a devolver.
 */
export async function getReceivables(today: string) {
  const supabase = await createClient();
  const until = dayStart(addDays(today, 1));
  const [dueRes, refundRes] = await Promise.all([
    supabase
      .from("booking_balances")
      .select("booking_id, starts_at, status, price_cents, paid_cents, balance_cents")
      .in("status", ["confirmed", "completed"])
      .gt("balance_cents", 0)
      .lt("starts_at", until)
      .order("starts_at")
      .limit(200),
    supabase
      .from("booking_balances")
      .select("booking_id, starts_at, status, price_cents, paid_cents, balance_cents")
      .eq("status", "cancelled")
      .lt("balance_cents", 0)
      .order("starts_at")
      .limit(200),
  ]);
  if (dueRes.error) throw dueRes.error;
  if (refundRes.error) throw refundRes.error;

  const ids = [...dueRes.data, ...refundRes.data].map((r) => r.booking_id!).filter(Boolean);
  const info = new Map<string, { court: string | null; customer: string | null }>();
  if (ids.length) {
    const { data, error } = await supabase.from("bookings").select("id, courts(name), customers(full_name)").in("id", ids);
    if (error) throw error;
    data.forEach((b) => info.set(b.id, { court: b.courts?.name ?? null, customer: b.customers?.full_name ?? null }));
  }
  const withInfo = <T extends { booking_id: string | null }>(rows: T[]) =>
    rows.map((r) => ({ ...r, ...(info.get(r.booking_id ?? "") ?? { court: null, customer: null }) }));

  return { due: withInfo(dueRes.data), refunds: withInfo(refundRes.data) };
}
