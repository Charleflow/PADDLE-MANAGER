import { describe, expect, it } from "vitest";
import { heatmap, occupancyPct, perDay, periodRange, summarize, topCustomers, type BookingRow } from "@/features/stats/compute";

const occ = (day: string, court: string, booked: number, blocked = 0) => ({
  day,
  court_id: court,
  court_name: court.toUpperCase(),
  available_minutes: 600,
  blocked_minutes: blocked,
  booked_minutes: booked,
});
const bk = (over: Partial<BookingRow>): BookingRow => ({
  status: "confirmed",
  court_id: "c1",
  starts_at: "2026-12-15T21:00:00Z",
  price_cents: 3_000_000,
  customer_id: "a",
  customer_name: "Ana",
  day: "2026-12-15",
  weekday: 1,
  time: "18:00",
  ...over,
});

describe("estadísticas", () => {
  it("la ocupación descuenta lo bloqueado", () => {
    expect(occupancyPct(240, 600, 120)).toBe(50);
    expect(occupancyPct(0, 600, 600)).toBeNull();
  });

  it("resume ocupación, cancelaciones e ingresos", () => {
    const s = summarize(
      [occ("2026-12-15", "c1", 300), occ("2026-12-15", "c2", 0, 600)],
      [{ day: "2026-12-15", method: "cash", income_cents: 5_000_000, refunds_cents: 1_000_000 }],
      [bk({}), bk({ status: "cancelled" }), bk({ status: "no_show", price_cents: 2_000_000 }), bk({ price_cents: null })],
    );
    expect(s).toMatchObject({
      occupancyPct: 50,
      reservations: 3,
      cancelled: 1,
      cancelledPct: 25,
      noShows: 1,
      bookedValue: 5_000_000,
      avgPrice: 2_500_000,
      net: 4_000_000,
    });
  });

  it("incluye días sin datos", () => {
    expect(perDay(["2026-12-14", "2026-12-15"], [occ("2026-12-15", "c1", 120)], [])).toEqual([
      { day: "2026-12-14", occupancyPct: 0, netCents: 0 },
      { day: "2026-12-15", occupancyPct: 20, netCents: 0 },
    ]);
  });

  it("el mapa de calor cuenta turnos posibles por día de la semana y cancha", () => {
    // 15/12/2026 y 22/12/2026 son martes (weekday 1): 2 martes × 2 canchas = 4 turnos de 18:00
    const grid = heatmap(["2026-12-15", "2026-12-16", "2026-12-22"], ["18:00", "20:00"], 2, [bk({}), bk({ court_id: "c2" }), bk({ status: "cancelled" })]);
    expect(grid[1][0]).toEqual({ weekday: 1, time: "18:00", count: 2, pct: 50 });
    expect(grid[2][0].pct).toBe(0);
    expect(grid[0][0].pct).toBeNull();
  });

  it("ordena clientes por reservas", () => {
    const top = topCustomers([bk({}), bk({ customer_id: "b", customer_name: "Bea" }), bk({ customer_id: "b", customer_name: "Bea" }), bk({ customer_id: "b", status: "cancelled" })]);
    expect(top.map((c) => [c.name, c.reservations])).toEqual([["Bea", 2], ["Ana", 1]]);
  });

  it("calcula los períodos rápidos", () => {
    expect(periodRange("7d", "2026-12-15")).toEqual(["2026-12-09", "2026-12-15"]);
    expect(periodRange("mes", "2026-12-15")).toEqual(["2026-12-01", "2026-12-31"]);
    expect(periodRange("mes-anterior", "2026-01-10")).toEqual(["2025-12-01", "2025-12-31"]);
  });
});
