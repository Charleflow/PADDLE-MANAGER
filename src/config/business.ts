/**
 * Valores por defecto del complejo. En el paso 1 pasan a la tabla
 * `club_settings` y estos quedan solo como respaldo para tests y semillas.
 */
export const BUSINESS_DEFAULTS = {
  name: "Padel Manager",
  city: "San Salvador de Jujuy",
  timeZone: "America/Argentina/Jujuy",
  locale: "es-AR",
  currency: "ARS",
  openTime: "14:00",
  closeTime: "00:00",
  slotMinutes: 120,
  courts: ["Cancha 1", "Cancha 2"],
} as const;
