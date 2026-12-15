import "server-only";
import { generateSlots, localKey, type ScheduleConfig } from "@/lib/dates";
import { parseDbError } from "@/lib/db-errors";
import { normalizePhone } from "@/lib/phone";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type FieldErrors = Record<string, string[]>;

export async function getSchedule(supabase: Supabase): Promise<ScheduleConfig & { timeZone: string }> {
  const { data, error } = await supabase
    .from("club_settings")
    .select("time_zone, open_time, close_time, slot_minutes")
    .eq("id", 1)
    .single();
  if (error) throw error;
  return {
    openTime: data.open_time.slice(0, 5),
    closeTime: data.close_time.slice(0, 5),
    slotMinutes: data.slot_minutes,
    timeZone: data.time_zone,
  };
}

/** El turno de ese día que empieza en `start`, o un error para el formulario. */
export function findSlot(
  schedule: ScheduleConfig,
  date: string,
  start: string,
  { allowPast = false } = {},
): { slot: { start: Date; end: Date } } | { fieldErrors: FieldErrors } {
  const slot = generateSlots(date, schedule).find((x) => x.start.getTime() === new Date(start).getTime());
  if (!slot) return { fieldErrors: { start: ["Ese horario no es un turno de ese día"] } };
  if (!allowPast && slot.start.getTime() <= Date.now()) return { fieldErrors: { start: ["Ese turno ya empezó"] } };
  return { slot };
}

/**
 * El cliente elegido, el que ya tiene ese teléfono o uno nuevo con ese nombre.
 * Así no se duplican clientes al cargar desde WhatsApp.
 */
export async function resolveCustomer(
  supabase: Supabase,
  input: { customerId: string | null; fullName: string | null; phone: string | null },
): Promise<{ id: string } | { fieldErrors: FieldErrors } | { message: string }> {
  if (input.customerId) return { id: input.customerId };

  const phone = input.phone ? normalizePhone(input.phone) : null;
  if (input.phone && !phone) return { fieldErrors: { phone: ["Teléfono inválido. Ejemplo: 388 412-3456"] } };
  if (phone) {
    const { data } = await supabase.from("customers").select("id").eq("phone_e164", phone).maybeSingle();
    if (data) return { id: data.id };
  }
  if (!input.fullName || input.fullName.length < 2) {
    return {
      fieldErrors: {
        fullName: [phone ? "Ese teléfono no es de ningún cliente: poné su nombre" : "Poné el nombre o el teléfono del cliente"],
      },
    };
  }
  const { data, error } = await supabase
    .from("customers")
    .insert({ full_name: input.fullName, phone_e164: phone })
    .select("id")
    .single();
  if (error) return { message: parseDbError(error).message };
  return { id: data.id };
}

export type DayAvailability = {
  date: string;
  courts: { id: string; name: string }[];
  slots: {
    start: string;
    end: string;
    past: boolean;
    /** Por cancha: quién la ocupa (null = libre) y el precio del turno. */
    courts: Record<string, { takenBy: string | null; priceCents: number | null }>;
  }[];
};

/** Turnos de un día con lo que ocupa cada cancha y su precio. */
export async function getDayAvailability(
  supabase: Supabase,
  date: string,
  excludeBookingId?: string,
): Promise<DayAvailability> {
  const schedule = await getSchedule(supabase);
  const slots = generateSlots(date, schedule);
  const [courtsRes, pricesRes] = await Promise.all([
    supabase.from("courts").select("id, name").eq("active", true).order("sort_order").order("name"),
    supabase.rpc("price_matrix"),
  ]);
  if (courtsRes.error) throw courtsRes.error;
  if (pricesRes.error) throw pricesRes.error;
  if (slots.length === 0) return { date, courts: courtsRes.data, slots: [] };

  let q = supabase
    .from("bookings")
    .select("id, court_id, kind, starts_at, ends_at, block_reason, customers(full_name)")
    .neq("status", "cancelled")
    .lt("starts_at", slots.at(-1)!.end.toISOString())
    .gt("ends_at", slots[0].start.toISOString());
  if (excludeBookingId) q = q.neq("id", excludeBookingId);
  const { data: bookings, error } = await q;
  if (error) throw error;

  const prices = new Map(
    pricesRes.data.map((p) => [`${p.court_id}|${p.weekday}|${p.start_time.slice(0, 5)}`, p.amount_cents]),
  );
  const now = Date.now();
  return {
    date,
    courts: courtsRes.data,
    slots: slots.map((s) => {
      const key = localKey(s.start.toISOString(), schedule.timeZone);
      return {
        start: s.start.toISOString(),
        end: s.end.toISOString(),
        past: s.start.getTime() <= now,
        courts: Object.fromEntries(
          courtsRes.data.map((c) => {
            const hit = bookings.find(
              (b) => b.court_id === c.id && new Date(b.starts_at) < s.end && s.start < new Date(b.ends_at),
            );
            const takenBy = hit
              ? hit.kind === "block"
                ? `Bloqueado${hit.block_reason ? `: ${hit.block_reason}` : ""}`
                : (hit.customers?.full_name ?? "Reservado")
              : null;
            return [c.id, { takenBy, priceCents: prices.get(`${c.id}|${key}`) ?? null }];
          }),
        ),
      };
    }),
  };
}
