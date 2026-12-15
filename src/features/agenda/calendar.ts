/**
 * Fechas de la agenda como texto "AAAA-MM-DD" (días del complejo, sin hora).
 * Se calculan en UTC puro para no depender de la zona del navegador.
 */
export type AgendaView = "dia" | "semana" | "mes";
export const AGENDA_VIEWS: AgendaView[] = ["dia", "semana", "mes"];

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function toUTC(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function isISODate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO.test(value)) return false;
  return fromUTC(toUTC(value)) === value; // descarta 2026-02-31
}

export function addDays(date: string, days: number) {
  const d = toUTC(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUTC(d);
}

export function addMonths(date: string, months: number) {
  const d = toUTC(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return fromUTC(d);
}

/** 0 = domingo … 6 = sábado */
export function weekday(date: string) {
  return toUTC(date).getUTCDay();
}

/** Lunes de la semana de `date` (la semana argentina empieza el lunes). */
export function startOfWeek(date: string) {
  return addDays(date, -((weekday(date) + 6) % 7));
}

export function weekDays(date: string) {
  const start = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function startOfMonth(date: string) {
  return `${date.slice(0, 7)}-01`;
}

/** Semanas (de lunes a domingo) que cubren el mes de `date`, completas. */
export function monthGrid(date: string): string[][] {
  const first = startOfMonth(date);
  const lastDay = addDays(addMonths(first, 1), -1);
  const weeks: string[][] = [];
  let cursor = startOfWeek(first);
  while (cursor <= lastDay) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(cursor, i)));
    cursor = addDays(cursor, 7);
  }
  return weeks;
}

export function sameMonth(a: string, b: string) {
  return a.slice(0, 7) === b.slice(0, 7);
}

/** Días que abarca cada vista: [primero, último]. */
export function rangeFor(view: AgendaView, date: string): [string, string] {
  if (view === "dia") return [date, date];
  if (view === "semana") {
    const days = weekDays(date);
    return [days[0], days[6]];
  }
  const weeks = monthGrid(date);
  return [weeks[0][0], weeks.at(-1)![6]];
}

/** Fecha a la que llevan los botones anterior / siguiente. */
export function shift(view: AgendaView, date: string, direction: 1 | -1) {
  if (view === "dia") return addDays(date, direction);
  if (view === "semana") return addDays(date, 7 * direction);
  return addMonths(date, direction);
}

export function parseAgendaParams(
  params: Record<string, string | string[] | undefined>,
  today: string,
): { view: AgendaView; date: string } {
  const view = AGENDA_VIEWS.includes(params.vista as AgendaView) ? (params.vista as AgendaView) : "dia";
  const date = isISODate(params.fecha) ? params.fecha : today;
  return { view, date };
}

export function agendaHref(view: AgendaView, date: string) {
  return `/agenda?vista=${view}&fecha=${date}`;
}

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const DAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
export const SHORT_DAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/** Título de cada vista: "martes 15 de diciembre", "15 al 21 de diciembre", "diciembre de 2026". */
export function viewTitle(view: AgendaView, date: string) {
  const [y, m, d] = date.split("-").map(Number);
  if (view === "dia") return `${DAYS[weekday(date)]} ${d} de ${MONTHS[m - 1]} de ${y}`;
  if (view === "mes") return `${MONTHS[m - 1]} de ${y}`;
  const [from, to] = rangeFor("semana", date);
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  if (fm === tm) return `${fd} al ${td} de ${MONTHS[tm - 1]} de ${ty}`;
  if (fy === ty) return `${fd} de ${MONTHS[fm - 1]} al ${td} de ${MONTHS[tm - 1]} de ${ty}`;
  return `${fd} de ${MONTHS[fm - 1]} de ${fy} al ${td} de ${MONTHS[tm - 1]} de ${ty}`;
}

export function dayNumber(date: string) {
  return Number(date.slice(8));
}
