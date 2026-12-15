import { parsePhoneNumberFromString } from "libphonenumber-js";

/**
 * Normaliza un teléfono argentino al formato E.164 que usa WhatsApp
 * (por ejemplo "0388 15-412-3456" → "+5493884123456").
 *
 * Los clientes reservan por WhatsApp, así que se tratan como celulares:
 * si el número argentino llega sin el 9 de celular ("388 412 3456"),
 * se le agrega. Devuelve null si el número no es válido.
 */
export function normalizePhone(input: string): string | null {
  const phone = parsePhoneNumberFromString(input, "AR");
  if (!phone || !phone.isValid()) return null;

  if (phone.countryCallingCode === "54" && !phone.nationalNumber.startsWith("9")) {
    const mobile = parsePhoneNumberFromString(`+549${phone.nationalNumber}`);
    if (mobile?.isValid()) return mobile.number;
  }
  return phone.number;
}

/** +5493884123456 → +54 9 388 412 3456 */
export function formatPhone(e164: string): string {
  const phone = parsePhoneNumberFromString(e164);
  return phone ? phone.formatInternational() : e164;
}
