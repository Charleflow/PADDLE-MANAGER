import { z } from "zod";
import { normalizePhone } from "@/lib/phone";

const optionalText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(max).nullable());

export const customerSchema = z.object({
  id: z.preprocess((v) => (v === "" || v == null ? null : v), z.uuid().nullable()),
  fullName: z.string().trim().min(2, "Poné nombre y apellido").max(80, "Máximo 80 caracteres"),
  phone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) return null;
      const e164 = normalizePhone(v);
      if (!e164) {
        ctx.addIssue({ code: "custom", message: "Teléfono inválido. Ejemplo: 388 412-3456" });
        return z.NEVER;
      }
      return e164;
    }),
  email: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? v.trim().toLowerCase() : null),
    z.email("Email inválido").nullable(),
  ),
  notes: optionalText(500),
});

export type CustomerInput = z.infer<typeof customerSchema>;

/**
 * Prepara la búsqueda: texto para el nombre y, si hay suficientes números,
 * los dígitos para buscar por teléfono. Quita caracteres que alteran el filtro.
 */
export function parseCustomerSearch(q: unknown): { text: string; digits: string | null } | null {
  if (typeof q !== "string") return null;
  const text = q.replace(/[,()%*\\"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!text) return null;
  const digits = text.replace(/\D/g, "");
  return { text, digits: digits.length >= 3 ? digits : null };
}
