/**
 * Cálculos de estadísticas, sin acceso a la base para poder testearlos.
 * Fechas de día: AAAA-MM-DD en la hora del complejo.
 */

export type OccupancyRow = {
  day: string;
  court_id: string;
  court_name: string;
  available_minutes: number;
  blocked_minutes: number;
  booked_minutes: number;
};
export type RevenueRow = { day: string; method: string; income_cents: number; refunds_cents: number };
export type BookingRow = {
  status: "confirmed" | "completed" | "no_show" | "cancelled";
  court_id: string;
  starts_at: string;
  price_cents: number | null;
  customer_id: string | null;
  customer_name: string | null;
  /** Día (AAAA-MM-DD), día de la semana (0 = lunes) y hora local "HH:mm" del inicio. */
  day: string;
  weekday: number;
  time: string;
};

/** Ocupación = minutos reservados / minutos que se podían reservar (sin bloqueos). */
export function occupancyPct(booked: number, available: number, blocked: number): number | null {
  const bookable = available - blocked;
  if (bookable <= 0) return null;
  return Math.min(100, Math.round((booked / bookable) * 1000) / 10);
}

export function summarize(occupancy: OccupancyRow[], revenue: RevenueRow[], bookings: BookingRow[]) {
  const sum = (rows: OccupancyRow[], k: keyof OccupancyRow) => rows.reduce((s, r) => s + Number(r[k]), 0);
  const active = bookings.filter((b) => b.status !== "cancelled");
  const cancelled = bookings.length - active.length;
  const priced = active.filter((b) => b.price_cents !== null);
  const income = revenue.reduce((s, r) => s + Number(r.income_cents), 0);
  const refunds = revenue.reduce((s, r) => s + Number(r.refunds_cents), 0);

  return {
    occupancyPct: occupancyPct(sum(occupancy, "booked_minutes"), sum(occupancy, "available_minutes"), sum(occupancy, "blocked_minutes")),
    reservations: active.length,
    cancelled,
    cancelledPct: bookings.length ? Math.round((cancelled / bookings.length) * 1000) / 10 : null,
    noShows: active.filter((b) => b.status === "no_show").length,
    bookedValue: priced.reduce((s, b) => s + (b.price_cents ?? 0), 0),
    avgPrice: priced.length ? Math.round(priced.reduce((s, b) => s + (b.price_cents ?? 0), 0) / priced.length) : null,
    income,
    refunds,
    net: income - refunds,
  };
}

/** Ocupación y cobros por día, con todos los días del período aunque no haya datos. */
export function perDay(days: string[], occupancy: OccupancyRow[], revenue: RevenueRow[]) {
  return days.map((day) => {
    const occ = occupancy.filter((r) => r.day === day);
    const rev = revenue.filter((r) => r.day === day);
    return {
      day,
      occupancyPct:
        occupancyPct(
          occ.reduce((s, r) => s + r.booked_minutes, 0),
          occ.reduce((s, r) => s + r.available_minutes, 0),
          occ.reduce((s, r) => s + r.blocked_minutes, 0),
        ) ?? 0,
      netCents: rev.reduce((s, r) => s + Number(r.income_cents) - Number(r.refunds_cents), 0),
    };
  });
}

export function perCourt(occupancy: OccupancyRow[], bookings: BookingRow[]) {
  const courts = new Map<string, string>();
  occupancy.forEach((r) => courts.set(r.court_id, r.court_name));
  return [...courts].map(([id, name]) => {
    const occ = occupancy.filter((r) => r.court_id === id);
    const mine = bookings.filter((b) => b.court_id === id && b.status !== "cancelled");
    return {
      id,
      name,
      occupancyPct: occupancyPct(
        occ.reduce((s, r) => s + r.booked_minutes, 0),
        occ.reduce((s, r) => s + r.available_minutes, 0),
        occ.reduce((s, r) => s + r.blocked_minutes, 0),
      ),
      reservations: mine.length,
      bookedValue: mine.reduce((s, b) => s + (b.price_cents ?? 0), 0),
    };
  });
}

export function perMethod(revenue: RevenueRow[]) {
  const map = new Map<string, number>();
  revenue.forEach((r) => map.set(r.method, (map.get(r.method) ?? 0) + Number(r.income_cents) - Number(r.refunds_cents)));
  return [...map].map(([method, netCents]) => ({ method, netCents })).sort((a, b) => b.netCents - a.netCents);
}

/**
 * Qué horarios se llenan: por día de la semana y hora de inicio, el porcentaje
 * de turnos reservados sobre los que hubo (días de ese tipo en el período × canchas).
 */
export function heatmap(days: string[], times: string[], courtCount: number, bookings: BookingRow[]) {
  const weekdayOf = (d: string) => (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7;
  const daysPerWeekday = Array.from({ length: 7 }, (_, w) => days.filter((d) => weekdayOf(d) === w).length);
  const active = bookings.filter((b) => b.status !== "cancelled");
  return Array.from({ length: 7 }, (_, weekday) =>
    times.map((time) => {
      const count = active.filter((b) => b.weekday === weekday && b.time === time).length;
      const possible = daysPerWeekday[weekday] * courtCount;
      return { weekday, time, count, pct: possible ? Math.round((count / possible) * 100) : null };
    }),
  );
}

export function topCustomers(bookings: BookingRow[], limit = 5) {
  const map = new Map<string, { id: string; name: string; reservations: number; value: number }>();
  for (const b of bookings) {
    if (b.status === "cancelled" || !b.customer_id) continue;
    const cur = map.get(b.customer_id) ?? { id: b.customer_id, name: b.customer_name ?? "", reservations: 0, value: 0 };
    cur.reservations += 1;
    cur.value += b.price_cents ?? 0;
    map.set(b.customer_id, cur);
  }
  return [...map.values()].sort((a, b) => b.reservations - a.reservations || b.value - a.value).slice(0, limit);
}

/** Períodos rápidos. `today` = AAAA-MM-DD. */
export type PeriodKey = "7d" | "30d" | "mes" | "mes-anterior";
export function periodRange(key: PeriodKey, today: string): [string, string] {
  const shift = (d: string, n: number) => {
    const x = new Date(`${d}T12:00:00Z`);
    x.setUTCDate(x.getUTCDate() + n);
    return x.toISOString().slice(0, 10);
  };
  const [y, m] = today.split("-").map(Number);
  const monthStart = `${y}-${String(m).padStart(2, "0")}-01`;
  const lastOfMonth = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
  switch (key) {
    case "7d":
      return [shift(today, -6), today];
    case "30d":
      return [shift(today, -29), today];
    case "mes":
      return [monthStart, lastOfMonth(y, m)];
    case "mes-anterior": {
      const py = m === 1 ? y - 1 : y;
      const pm = m === 1 ? 12 : m - 1;
      return [`${py}-${String(pm).padStart(2, "0")}-01`, lastOfMonth(py, pm)];
    }
  }
}
