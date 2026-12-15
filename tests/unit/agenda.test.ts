import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  isISODate,
  monthGrid,
  parseAgendaParams,
  rangeFor,
  shift,
  startOfWeek,
  viewTitle,
} from "@/features/agenda/calendar";
import { buildCells, occupancy, type AgendaBooking } from "@/features/agenda/grid";
import { generateSlots } from "@/lib/dates";

describe("calendario de la agenda", () => {
  it("valida fechas reales", () => {
    expect(isISODate("2026-12-15")).toBe(true);
    expect(isISODate("2026-02-31")).toBe(false);
    expect(isISODate("15/12/2026")).toBe(false);
  });

  it("suma días y meses cruzando fin de año y meses cortos", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2026-12-15", -1)).toBe("2026-11-15");
  });

  it("la semana empieza el lunes", () => {
    expect(startOfWeek("2026-12-15")).toBe("2026-12-14"); // martes → lunes
    expect(startOfWeek("2026-12-20")).toBe("2026-12-14"); // domingo → lunes anterior
    expect(rangeFor("semana", "2026-12-15")).toEqual(["2026-12-14", "2026-12-20"]);
  });

  it("la grilla del mes tiene semanas completas", () => {
    const weeks = monthGrid("2026-12-15");
    expect(weeks[0][0]).toBe("2026-11-30");
    expect(weeks.at(-1)![6]).toBe("2027-01-03");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("anterior y siguiente según la vista", () => {
    expect(shift("dia", "2026-12-15", 1)).toBe("2026-12-16");
    expect(shift("semana", "2026-12-15", -1)).toBe("2026-12-08");
    expect(shift("mes", "2026-12-15", 1)).toBe("2027-01-15");
  });

  it("lee los parámetros de la URL con valores por defecto seguros", () => {
    expect(parseAgendaParams({}, "2026-12-15")).toEqual({ view: "dia", date: "2026-12-15" });
    expect(parseAgendaParams({ vista: "mes", fecha: "2027-01-02" }, "2026-12-15")).toEqual({
      view: "mes",
      date: "2027-01-02",
    });
    expect(parseAgendaParams({ vista: "año", fecha: "ayer" }, "2026-12-15")).toEqual({
      view: "dia",
      date: "2026-12-15",
    });
  });

  it("títulos en español", () => {
    expect(viewTitle("dia", "2026-12-15")).toBe("martes 15 de diciembre de 2026");
    expect(viewTitle("semana", "2026-12-15")).toBe("14 al 20 de diciembre de 2026");
    expect(viewTitle("semana", "2026-12-30")).toBe("28 de diciembre de 2026 al 3 de enero de 2027");
    expect(viewTitle("mes", "2026-12-15")).toBe("diciembre de 2026");
  });
});

describe("grilla de turnos", () => {
  const slots = generateSlots("2026-12-15", { openTime: "14:00", closeTime: "00:00", slotMinutes: 120 }).map(
    (s) => ({ start: s.start.toISOString(), end: s.end.toISOString() }),
  );
  const courts = [
    { id: "c1", name: "Cancha 1" },
    { id: "c2", name: "Cancha 2" },
  ];
  const booking = (over: Partial<AgendaBooking>): AgendaBooking => ({
    id: "b",
    courtId: "c1",
    kind: "reservation",
    status: "confirmed",
    startsAt: "2026-12-15T21:00:00Z", // 18:00 Jujuy
    endsAt: "2026-12-15T23:00:00Z",
    customerName: "Martina",
    customerId: null,
    customerPhone: null,
    priceCents: 3000000,
    paidCents: 0,
    notes: null,
    blockReason: null,
    ...over,
  });
  const base = {
    slots,
    courts,
    requests: [],
    priceOf: () => 3000000,
    now: new Date("2026-12-15T12:00:00Z"),
  };

  it("marca reservas, bloqueos y libres en la cancha y turno correctos", () => {
    const cells = buildCells({
      ...base,
      bookings: [
        booking({ id: "r1" }),
        booking({ id: "bl", courtId: "c2", kind: "block", customerName: null, startsAt: "2026-12-15T17:00:00Z", endsAt: "2026-12-15T19:00:00Z" }),
      ],
    });
    expect(cells[2][0].state).toBe("reserved"); // 18:00, cancha 1
    expect(cells[2][1].state).toBe("free");
    expect(cells[0][1].state).toBe("blocked"); // 14:00, cancha 2
    expect(cells[0][0].priceCents).toBe(3000000);
    expect(cells[2][0].priceCents).toBeNull();
  });

  it("las canceladas no ocupan el turno", () => {
    const cells = buildCells({ ...base, bookings: [booking({ status: "cancelled" })] });
    expect(cells[2][0].state).toBe("free");
  });

  it("una reserva más larga ocupa varios turnos y se marca como continuación", () => {
    const cells = buildCells({ ...base, bookings: [booking({ endsAt: "2026-12-16T01:00:00Z" })] });
    expect(cells[2][0].state).toBe("reserved");
    expect(cells[2][0].continues).toBe(false);
    expect(cells[3][0].state).toBe("reserved");
    expect(cells[3][0].continues).toBe(true);
  });

  it("los turnos ya terminados y libres quedan como pasados", () => {
    const cells = buildCells({ ...base, bookings: [], now: new Date("2026-12-15T20:00:00Z") }); // 17:00 Jujuy
    expect(cells[0][0].state).toBe("past");
    expect(cells[1][0].state).toBe("free"); // 16 a 18 todavía no terminó
  });

  it("muestra solicitudes pendientes de esa cancha o sin cancha elegida", () => {
    const cells = buildCells({
      ...base,
      bookings: [],
      requests: [
        { id: "q1", courtId: null, startsAt: "2026-12-15T21:00:00Z", endsAt: "2026-12-15T23:00:00Z", customerName: "Ana" },
        { id: "q2", courtId: "c2", startsAt: "2026-12-15T21:00:00Z", endsAt: "2026-12-15T23:00:00Z", customerName: "Leo" },
      ],
    });
    expect(cells[2][0].requests.map((r) => r.id)).toEqual(["q1"]);
    expect(cells[2][1].requests.map((r) => r.id)).toEqual(["q1", "q2"]);
  });

  it("calcula la ocupación sin contar los bloqueados como disponibles", () => {
    const cells = buildCells({
      ...base,
      bookings: [
        booking({ id: "r1" }),
        booking({ id: "bl", courtId: "c2", kind: "block", startsAt: "2026-12-15T17:00:00Z", endsAt: "2026-12-15T19:00:00Z" }),
      ],
    });
    const o = occupancy(cells);
    expect(o).toMatchObject({ reserved: 1, blocked: 1, total: 10, free: 8 });
    expect(o.ratio).toBeCloseTo(1 / 9);
  });
});
