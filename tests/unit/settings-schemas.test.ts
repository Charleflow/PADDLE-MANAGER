import { describe, expect, it } from "vitest";
import { courtSchema, priceRuleSchema, scheduleSchema } from "@/features/settings/schemas";

describe("scheduleSchema", () => {
  const base = { openTime: "14:00", closeTime: "00:00", slotMinutes: "120", requestExpiryHours: "" };

  it("acepta el horario estándar con cierre a medianoche", () => {
    expect(scheduleSchema.parse(base)).toEqual({
      openTime: "14:00",
      closeTime: "00:00",
      slotMinutes: 120,
      requestExpiryHours: null,
    });
  });

  it("rechaza un horario donde no entra ni un turno", () => {
    expect(scheduleSchema.safeParse({ ...base, openTime: "23:00" }).success).toBe(false);
  });

  it("valida la duración y el vencimiento", () => {
    expect(scheduleSchema.safeParse({ ...base, slotMinutes: "10" }).success).toBe(false);
    expect(scheduleSchema.parse({ ...base, requestExpiryHours: "12" }).requestExpiryHours).toBe(12);
  });
});

describe("priceRuleSchema", () => {
  const base = {
    id: "",
    label: "",
    courtId: "",
    weekday: "",
    fromTime: "18:00",
    toTime: "00:00",
    amount: "30.000",
    active: "on",
  };

  it("convierte el monto a centavos y los vacíos a null (todos los días, todas las canchas)", () => {
    expect(priceRuleSchema.parse(base)).toEqual({
      id: null,
      label: null,
      courtId: null,
      weekday: null,
      fromTime: "18:00",
      toTime: "00:00",
      amount: 3_000_000,
      active: true,
    });
  });

  it("acepta un día puntual (domingo = 0)", () => {
    expect(priceRuleSchema.parse({ ...base, weekday: "0" }).weekday).toBe(0);
  });

  it("rechaza montos inválidos y franjas al revés", () => {
    expect(priceRuleSchema.safeParse({ ...base, amount: "treinta" }).success).toBe(false);
    expect(priceRuleSchema.safeParse({ ...base, fromTime: "20:00", toTime: "18:00" }).success).toBe(false);
  });
});

describe("courtSchema", () => {
  it("pide nombre y acepta 'fuera de servicio'", () => {
    expect(courtSchema.safeParse({ name: " ", sortOrder: "1" }).success).toBe(false);
    expect(courtSchema.parse({ name: "Cancha 3", sortOrder: "3" })).toEqual({
      id: null,
      name: "Cancha 3",
      sortOrder: 3,
      active: false,
    });
  });
});
