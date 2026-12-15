import { z } from "zod";
import { parseARS } from "@/lib/money";

const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const optionalText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(max).nullable());

/** Monto en pesos como lo escribe la gente ("30.000"); vacío = sin precio. */
export const priceField = z.preprocess(
  emptyToNull,
  z
    .string()
    .nullable()
    .transform((v, ctx) => {
      if (v === null) return null;
      const cents = parseARS(v);
      if (cents === null || cents < 0) {
        ctx.addIssue({ code: "custom", message: "Monto inválido. Ejemplo: 30.000" });
        return z.NEVER;
      }
      return cents;
    }),
);

const slotFields = {
  date: z.iso.date("Elegí la fecha"),
  start: z.iso.datetime({ offset: true, message: "Elegí el horario" }),
  courtId: z.uuid("Elegí la cancha"),
  price: priceField,
  notes: optionalText(500),
};

export const manualBookingSchema = z.object({
  customerId: z.preprocess(emptyToNull, z.uuid().nullable()).default(null),
  fullName: optionalText(80),
  phone: optionalText(40),
  ...slotFields,
});

export const editBookingSchema = z.object({ bookingId: z.uuid(), ...slotFields });

export const cancelSchema = z.object({
  bookingId: z.uuid(),
  reason: optionalText(200),
});

export const attendanceSchema = z.object({
  bookingId: z.uuid(),
  status: z.enum(["confirmed", "completed", "no_show"]),
});

export const blocksSchema = z
  .object({
    courtIds: z.array(z.uuid()).min(1, "Elegí al menos una cancha"),
    date: z.iso.date("Elegí la fecha"),
    from: z.iso.datetime({ offset: true, message: "Elegí desde qué hora" }),
    to: z.iso.datetime({ offset: true, message: "Elegí hasta qué hora" }),
    reason: optionalText(120),
  })
  .refine((d) => new Date(d.to) > new Date(d.from), { path: ["to"], message: "Tiene que terminar después de empezar" });
