import "server-only";
import { createClient } from "@/lib/supabase/server";
import { parseCustomerSearch } from "./schemas";

export const PAGE_SIZE = 30;

export async function searchCustomers(q: unknown, page: number) {
  const supabase = await createClient();
  const search = parseCustomerSearch(q);
  let query = supabase
    .from("customer_summaries")
    .select(
      "id, full_name, phone_e164, bookings_count, cancelled_count, next_booking_at, last_played_at, due_cents, pending_requests",
      { count: "exact" },
    );

  if (search) {
    const filters = [`full_name.ilike.*${search.text}*`];
    // Los últimos dígitos alcanzan: "4123456" encuentra +5493884123456.
    if (search.digits) filters.push(`phone_e164.ilike.*${search.digits.slice(-10)}*`);
    query = query.or(filters.join(","));
  }

  const from = page * PAGE_SIZE;
  const { data, count, error } = await query.order("full_name").range(from, from + PAGE_SIZE - 1);
  if (error) throw error;
  return { customers: data, total: count ?? 0 };
}

export async function getCustomerDetail(id: string) {
  const supabase = await createClient();
  const [summary, bookings, requests, payments] = await Promise.all([
    supabase.from("customer_summaries").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("bookings")
      .select("id, starts_at, ends_at, status, price_cents, notes, cancel_reason, cancelled_at, courts(name)")
      .eq("customer_id", id)
      .order("starts_at", { ascending: false })
      .limit(100),
    supabase
      .from("booking_requests")
      .select("id, starts_at, ends_at, status, source, rejection_reason, created_at, courts(name)")
      .eq("customer_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("payments")
      .select("id, amount_cents, type, method, paid_at, booking_id, bookings!inner(customer_id, starts_at)")
      .eq("bookings.customer_id", id)
      .is("voided_at", null)
      .order("paid_at", { ascending: false })
      .limit(100),
  ]);
  for (const r of [summary, bookings, requests, payments]) if (r.error) throw r.error;
  if (!summary.data) return null;

  const balances = new Map<string, number>();
  const ids = (bookings.data ?? []).map((b) => b.id);
  if (ids.length) {
    const { data, error } = await supabase.from("booking_balances").select("booking_id, paid_cents").in("booking_id", ids);
    if (error) throw error;
    data.forEach((b) => b.booking_id && balances.set(b.booking_id, b.paid_cents ?? 0));
  }

  return {
    customer: summary.data,
    bookings: (bookings.data ?? []).map((b) => ({ ...b, paid_cents: balances.get(b.id) ?? 0 })),
    requests: requests.data ?? [],
    payments: payments.data ?? [],
  };
}
