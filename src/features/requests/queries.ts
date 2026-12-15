import "server-only";
import { localKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type CourtOption = {
  id: string;
  name: string;
  /** Quién ocupa ese horario en la cancha, o null si está libre. */
  takenBy: string | null;
  priceCents: number | null;
};

export type PendingRequest = {
  id: string;
  startsAt: string;
  endsAt: string;
  source: "whatsapp" | "phone" | "in_person" | "manual";
  notes: string | null;
  createdAt: string;
  expiresAt: string | null;
  preferredCourtId: string | null;
  customer: { id: string; name: string; phone: string | null };
  courts: CourtOption[];
  /** Otras solicitudes pendientes para el mismo horario. */
  competing: number;
};

const overlaps = (
  a: { starts_at: string; ends_at: string },
  b: { starts_at: string; ends_at: string },
) =>
  new Date(a.starts_at) < new Date(b.ends_at) &&
  new Date(b.starts_at) < new Date(a.ends_at);

export async function getPendingRequests(): Promise<PendingRequest[]> {
  const supabase = await createClient();
  // Las que ya empezaron o pasaron su plazo quedan como vencidas.
  await supabase.rpc("expire_requests");

  const [reqRes, courtsRes, settingsRes, pricesRes] = await Promise.all([
    supabase
      .from("booking_requests")
      .select(
        "id, court_id, starts_at, ends_at, source, notes, created_at, expires_at, customers(id, full_name, phone_e164)",
      )
      .eq("status", "pending")
      .order("starts_at"),
    supabase
      .from("courts")
      .select("id, name")
      .eq("active", true)
      .order("sort_order")
      .order("name"),
    supabase.from("club_settings").select("time_zone").eq("id", 1).single(),
    supabase.rpc("price_matrix"),
  ]);
  for (const r of [reqRes, courtsRes, settingsRes, pricesRes])
    if (r.error) throw r.error;
  const requests = reqRes.data!;
  if (requests.length === 0) return [];

  const from = requests.reduce(
    (m, r) => (r.starts_at < m ? r.starts_at : m),
    requests[0].starts_at,
  );
  const to = requests.reduce(
    (m, r) => (r.ends_at > m ? r.ends_at : m),
    requests[0].ends_at,
  );
  const { data: bookings, error } = await supabase
    .from("bookings")
    .select(
      "court_id, kind, starts_at, ends_at, block_reason, customers(full_name)",
    )
    .neq("status", "cancelled")
    .lt("starts_at", to)
    .gt("ends_at", from);
  if (error) throw error;

  const tz = settingsRes.data!.time_zone;
  const prices = new Map(
    pricesRes.data!.map((p) => [
      `${p.court_id}|${p.weekday}|${p.start_time.slice(0, 5)}`,
      p.amount_cents,
    ]),
  );

  return requests.map((r) => {
    const key = localKey(r.starts_at, tz);
    return {
      id: r.id,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      source: r.source,
      notes: r.notes,
      createdAt: r.created_at,
      expiresAt: r.expires_at,
      preferredCourtId: r.court_id,
      customer: {
        id: r.customers!.id,
        name: r.customers!.full_name,
        phone: r.customers!.phone_e164,
      },
      courts: courtsRes.data!.map((c) => {
        const hit = bookings.find((b) => b.court_id === c.id && overlaps(b, r));
        return {
          id: c.id,
          name: c.name,
          takenBy: hit
            ? hit.kind === "block"
              ? `Bloqueado: ${hit.block_reason ?? "sin motivo"}`
              : (hit.customers?.full_name ?? "Reservado")
            : null,
          priceCents: prices.get(`${c.id}|${key}`) ?? null,
        };
      }),
      competing: requests.filter((o) => o.id !== r.id && overlaps(o, r)).length,
    };
  });
}

export async function getRequestHistory() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("booking_requests")
    .select(
      "id, status, source, starts_at, ends_at, rejection_reason, decided_at, created_at, customers(id, full_name), courts(name), profiles:decided_by(full_name)",
    )
    .neq("status", "pending")
    .order("decided_at", { ascending: false, nullsFirst: false })
    .limit(50);
  if (error) throw error;
  return data;
}

/** Una solicitud recién resuelta, para armar el aviso por WhatsApp. */
export async function getDecidedRequest(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("booking_requests")
    .select(
      "id, status, customer_id, starts_at, ends_at, rejection_reason, customers(full_name, phone_e164), courts(name), bookings!booking_requests_booking_id_fkey(price_cents)",
    )
    .eq("id", id)
    .in("status", ["approved", "rejected"])
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getNewRequestContext(customerId: string | null) {
  const supabase = await createClient();
  const [settingsRes, courtsRes, customerRes] = await Promise.all([
    supabase
      .from("club_settings")
      .select("time_zone, open_time, close_time, slot_minutes")
      .eq("id", 1)
      .single(),
    supabase
      .from("courts")
      .select("id, name")
      .eq("active", true)
      .order("sort_order")
      .order("name"),
    customerId
      ? supabase
          .from("customers")
          .select("id, full_name, phone_e164")
          .eq("id", customerId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  for (const r of [settingsRes, courtsRes, customerRes])
    if (r.error) throw r.error;
  const s = settingsRes.data!;
  return {
    schedule: {
      openTime: s.open_time.slice(0, 5),
      closeTime: s.close_time.slice(0, 5),
      slotMinutes: s.slot_minutes,
      timeZone: s.time_zone,
    },
    courts: courtsRes.data!,
    customer: customerRes.data,
  };
}
