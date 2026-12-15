import { describe, expect, it } from "vitest";
import { attendanceSchema, blocksSchema, editBookingSchema, manualBookingSchema } from "@/features/bookings/schemas";

const ID = "10000000-0000-4000-a000-000000000001";
const slot = { date: "2026-12-16", start: "2026-12-16T21:00:00.000Z", courtId: ID };

describe("reservas manuales", () => {
  it("convierte precio y limpia campos vacíos", () => {
    expect(manualBookingSchema.parse({ ...slot, customerId: "", fullName: " Ana ", phone: "", price: "30.000", notes: " " })).toMatchObject({
      customerId: null,
      fullName: "Ana",
      phone: null,
      price: 3_000_000,
      notes: null,
    });
  });

  it("exige cancha y horario", () => {
    const r = manualBookingSchema.safeParse({ date: "2026-12-16", start: "", courtId: "" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["start", "courtId"]));
  });

  it("al modificar se puede dejar sin precio", () => {
    expect(editBookingSchema.parse({ ...slot, bookingId: ID, price: "" }).price).toBeNull();
  });
});

describe("asistencia y bloqueos", () => {
  it("solo acepta estados de asistencia", () => {
    expect(attendanceSchema.safeParse({ bookingId: ID, status: "no_show" }).success).toBe(true);
    expect(attendanceSchema.safeParse({ bookingId: ID, status: "cancelled" }).success).toBe(false);
  });

  it("un bloqueo necesita canchas y terminar después de empezar", () => {
    const base = { date: "2026-12-16", from: "2026-12-16T17:00:00.000Z", to: "2026-12-16T21:00:00.000Z" };
    expect(blocksSchema.safeParse({ ...base, courtIds: [ID] }).success).toBe(true);
    expect(blocksSchema.safeParse({ ...base, courtIds: [] }).success).toBe(false);
    const r = blocksSchema.safeParse({ ...base, courtIds: [ID], to: base.from });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].path).toEqual(["to"]);
  });
});
