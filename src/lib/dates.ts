import { TZDate } from "@date-fns/tz";
import { addDays, addMinutes } from "date-fns";
import { BUSINESS_DEFAULTS } from "@/config/business";

export const BUSINESS_TZ = BUSINESS_DEFAULTS.timeZone;
const LOCALE = BUSINESS_DEFAULTS.locale;

export type Slot = { start: Date; end: Date };

export type ScheduleConfig = {
  /** "HH:mm" en hora local del complejo. */
  openTime: string;
  /** "HH:mm". Si es menor o igual a openTime, se entiende que es del día siguiente (00:00 = medianoche). */
  closeTime: string;
  slotMinutes: number;
  timeZone?: string;
};

function parseHHmm(value: string): [number, number] {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) throw new Error(`Hora inválida: "${value}" (se espera HH:mm)`);
  return [Number(match[1]), Number(match[2])];
}

function parseISODate(value: string): [number, number, number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`Fecha inválida: "${value}" (se espera AAAA-MM-DD)`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/**
 * Turnos de un día de operación. `date` es el día en que abre el complejo
 * (AAAA-MM-DD, hora de Jujuy). Con 14:00 a 00:00 y 120 minutos devuelve
 * 14, 16, 18, 20 y 22 hs; el último termina a las 00:00 del día siguiente.
 */
export function generateSlots(date: string, config: ScheduleConfig): Slot[] {
  const tz = config.timeZone ?? BUSINESS_TZ;
  if (!Number.isInteger(config.slotMinutes) || config.slotMinutes <= 0) {
    throw new Error("La duración del turno debe ser un entero positivo");
  }
  const [y, m, d] = parseISODate(date);
  const [oh, om] = parseHHmm(config.openTime);
  const [ch, cm] = parseHHmm(config.closeTime);

  const open = new TZDate(y, m - 1, d, oh, om, tz);
  let close = new TZDate(y, m - 1, d, ch, cm, tz);
  if (close.getTime() <= open.getTime()) close = addDays(close, 1);

  const slots: Slot[] = [];
  let start: Date = open;
  while (addMinutes(start, config.slotMinutes).getTime() <= close.getTime()) {
    const end = addMinutes(start, config.slotMinutes);
    slots.push({ start: new Date(start.getTime()), end: new Date(end.getTime()) });
    start = end;
  }
  return slots;
}

/** Día de hoy (AAAA-MM-DD) en la zona del complejo. */
export function todayInBusinessTz(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** 14:00 */
export function formatTime(date: Date): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: BUSINESS_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

/** 15/12/2026 */
export function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: BUSINESS_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

/** martes, 15 de diciembre de 2026 */
export function formatLongDate(date: Date): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: BUSINESS_TZ,
    dateStyle: "full",
  }).format(date);
}

/** 14:00 a 16:00 */
export function formatSlot(slot: Slot): string {
  return `${formatTime(slot.start)} a ${formatTime(slot.end)}`;
}

/**
 * Día de la semana (0 = domingo) y hora local de un instante: "2|18:00".
 * Sirve para buscar el precio de un turno en la grilla de precios.
 */
export function localKey(iso: string, timeZone: string = BUSINESS_TZ): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return `${dow}|${get("hour")}:${get("minute")}`;
}

/** "martes 15/12" */
export function formatDayShort(date: Date): string {
  const weekday = new Intl.DateTimeFormat(LOCALE, { timeZone: BUSINESS_TZ, weekday: "long" }).format(date);
  const dm = new Intl.DateTimeFormat(LOCALE, { timeZone: BUSINESS_TZ, day: "2-digit", month: "2-digit" }).format(date);
  return `${weekday} ${dm}`;
}
