import { formatDayShort, formatTime } from "@/lib/dates";
import { formatARS } from "@/lib/money";

/**
 * Textos para avisar al cliente por WhatsApp. Por ahora se abren en
 * WhatsApp con el texto listo (enlace wa.me) y la persona lo envía; cuando
 * se conecte la API de WhatsApp (paso 10) se van a mandar desde la app.
 */
type Slot = { startsAt: string; endsAt: string };

export function firstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] ?? "";
}

export function slotText({ startsAt, endsAt }: Slot) {
  const start = new Date(startsAt);
  return `${formatDayShort(start)} de ${formatTime(start)} a ${formatTime(new Date(endsAt))}`;
}

export function approvedMessage(
  input: Slot & {
    customerName: string;
    courtName: string;
    priceCents: number | null;
  },
) {
  const price = input.priceCents
    ? ` El valor del turno es ${formatARS(input.priceCents)}.`
    : "";
  return `¡Hola ${firstName(input.customerName)}! Tu reserva quedó confirmada para el ${slotText(input)} en ${input.courtName}.${price} ¡Te esperamos!`;
}

export function rejectedMessage(
  input: Slot & { customerName: string; reason: string | null },
) {
  const reason = input.reason ? ` (${input.reason})` : "";
  return `¡Hola ${firstName(input.customerName)}! Lamentablemente no podemos confirmarte el turno del ${slotText(input)}${reason}. Si querés, te pasamos otros horarios disponibles.`;
}

/** Enlace que abre WhatsApp con el mensaje escrito, listo para enviar. */
export function whatsappMessageHref(e164: string, text: string): string {
  return `https://wa.me/${e164.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}
