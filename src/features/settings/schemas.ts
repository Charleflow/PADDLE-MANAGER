import { z } from "zod";
import { parseARS } from "@/lib/money";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida (HH:mm)");
const optionalUuid = z.preprocess((v) => (v === "" || v == null ? null : v), z.uuid().nullable());
const checkbox = z.preprocess((v) => v === "on" || v === "true", z.boolean());

export const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;
/** Orden de lectura argentino: lunes primero. */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** Minutos desde 00:00. "00:00" como cierre cuenta como 24:00. */
export function minutesOf(time: string, asClose = false) {
  const [h, m] = time.split(":").map(Number);
  const value = h * 60 + m;
  return asClose && value === 0 ? 24 * 60 : value;
}

export const courtSchema = z.object({
  id: optionalUuid,
  name: z.string().trim().min(1, "Poné un nombre").max(40, "Máximo 40 caracteres"),
  sortOrder: z.coerce.number().int().min(0).max(99),
  active: checkbox,
});

export const scheduleSchema = z
  .object({
    openTime: hhmm,
    closeTime: hhmm,
    slotMinutes: z.coerce
      .number()
      .int("Usá minutos enteros")
      .min(30, "Mínimo 30 minutos")
      .max(240, "Máximo 240 minutos"),
    requestExpiryHours: z.preprocess(
      (v) => (v === "" || v == null ? null : v),
      z.coerce.number().int().min(1, "Mínimo 1 hora").max(168, "Máximo 168 horas (7 días)").nullable(),
    ),
  })
  .superRefine((d, ctx) => {
    const open = minutesOf(d.openTime);
    let close = minutesOf(d.closeTime);
    if (close <= open) close += 24 * 60;
    if (close - open < d.slotMinutes) {
      ctx.addIssue({ code: "custom", path: ["closeTime"], message: "El horario no alcanza para un turno" });
    }
  });

export const priceRuleSchema = z
  .object({
    id: optionalUuid,
    label: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(60).nullable()),
    courtId: optionalUuid,
    weekday: z.preprocess(
      (v) => (v === "" || v == null ? null : v),
      z.coerce.number().int().min(0).max(6).nullable(),
    ),
    fromTime: hhmm,
    toTime: hhmm,
    amount: z
      .string()
      .transform((v, ctx) => {
        const cents = parseARS(v);
        if (cents === null || cents < 0) {
          ctx.addIssue({ code: "custom", message: "Ingresá un monto válido, por ejemplo 30.000" });
          return z.NEVER;
        }
        return cents;
      }),
    active: checkbox,
  })
  .refine((d) => minutesOf(d.fromTime) < minutesOf(d.toTime, true), {
    path: ["toTime"],
    message: "La hora final tiene que ser posterior a la inicial (00:00 = medianoche)",
  });

export type FieldErrors = Record<string, string[] | undefined>;
