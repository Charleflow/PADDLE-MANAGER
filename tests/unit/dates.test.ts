import { describe, expect, it } from "vitest";
import { formatLongDate, formatShortDate, formatSlot, formatTime, generateSlots, todayInBusinessTz } from "@/lib/dates";

const standard = { openTime: "14:00", closeTime: "00:00", slotMinutes: 120 };

describe("generateSlots", () => {
  it("genera 5 turnos de 120 minutos entre 14:00 y 00:00", () => {
    const slots = generateSlots("2026-12-15", standard);
    expect(slots.map(formatSlot)).toEqual([
      "14:00 a 16:00",
      "16:00 a 18:00",
      "18:00 a 20:00",
      "20:00 a 22:00",
      "22:00 a 00:00",
    ]);
  });

  it("usa la hora de Jujuy (UTC-3) y el último turno termina al día siguiente", () => {
    const slots = generateSlots("2026-12-15", standard);
    expect(slots[0].start.toISOString()).toBe("2026-12-15T17:00:00.000Z");
    expect(slots[4].end.toISOString()).toBe("2026-12-16T03:00:00.000Z");
  });

  it("se adapta si cambia el horario de cierre o la duración", () => {
    expect(generateSlots("2026-12-15", { ...standard, closeTime: "02:00" })).toHaveLength(6);
    expect(generateSlots("2026-12-15", { ...standard, slotMinutes: 90 })).toHaveLength(6);
  });

  it("no crea un turno incompleto al final", () => {
    const slots = generateSlots("2026-12-15", { ...standard, closeTime: "23:00" });
    expect(slots.map(formatSlot).at(-1)).toBe("20:00 a 22:00");
  });

  it("rechaza datos inválidos", () => {
    expect(() => generateSlots("15/12/2026", standard)).toThrow();
    expect(() => generateSlots("2026-12-15", { ...standard, openTime: "25:00" })).toThrow();
    expect(() => generateSlots("2026-12-15", { ...standard, slotMinutes: 0 })).toThrow();
  });
});

describe("formatos de fecha argentinos", () => {
  const date = new Date("2026-12-15T17:00:00.000Z");

  it("muestra hora local de Jujuy", () => {
    expect(formatTime(date)).toBe("14:00");
  });

  it("muestra fecha corta dd/mm/aaaa", () => {
    expect(formatShortDate(date)).toBe("15/12/2026");
  });

  it("muestra fecha larga en español", () => {
    expect(formatLongDate(date)).toBe("martes, 15 de diciembre de 2026");
  });

  it("calcula el día de hoy en Jujuy y no en UTC", () => {
    // 02:00 UTC del 16 = 23:00 del 15 en Jujuy
    expect(todayInBusinessTz(new Date("2026-12-16T02:00:00.000Z"))).toBe("2026-12-15");
  });
});
