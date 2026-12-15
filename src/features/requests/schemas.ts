import { z } from "zod";
import { parseARS } from "@/lib/money";

const emptyToNull = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? null : v;
const optionalText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? v.trim() : null),
    z.string().max(max).nullable(),
  );

export const REQUEST_SOURCES = [
  "whatsapp",
  "phone",
  "in_person",
  "manual",
] as const;

/** El nombre solo hace falta si el teléfono no es de un cliente que ya existe (lo ve la acción). */
export const newRequestSchema = z.object({
  customerId: z.preprocess(emptyToNull, z.uuid().nullable()).default(null),
  fullName: optionalText(80),
  phone: optionalText(40),
  date: z.iso.date("Elegí la fecha"),
  start: z.iso.datetime({ offset: true, message: "Elegí el horario" }),
  courtId: z.preprocess(emptyToNull, z.uuid().nullable()).default(null),
  source: z.enum(REQUEST_SOURCES, "Elegí por dónde llegó"),
  notes: optionalText(500),
  /** Mensaje de WhatsApp del que sale la solicitud (queda vinculado y atendido). */
  messageId: z.preprocess(emptyToNull, z.uuid().nullable()).default(null),
});

/** Monto en pesos como lo escribe la gente; vacío = sin precio. */
const priceField = z.preprocess(
  emptyToNull,
  z
    .string()
    .nullable()
    .transform((v, ctx) => {
      if (v === null) return null;
      const cents = parseARS(v);
      if (cents === null || cents < 0) {
        ctx.addIssue({
          code: "custom",
          message: "Monto inválido. Ejemplo: 30.000",
        });
        return z.NEVER;
      }
      return cents;
    }),
);

export const approveSchema = z.object({
  requestId: z.uuid(),
  courtId: z.uuid("Elegí la cancha"),
  price: priceField,
  notes: optionalText(500),
});

export const rejectSchema = z.object({
  requestId: z.uuid(),
  reason: optionalText(200),
});
