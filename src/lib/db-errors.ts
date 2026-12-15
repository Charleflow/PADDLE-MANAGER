/**
 * Traduce los errores que devuelve la base a mensajes para mostrar.
 * Las funciones SQL (supabase/migrations/*_booking_functions.sql) ya
 * mandan el mensaje en español y un código en `hint`.
 */
export type DbErrorCode =
  | "slot_taken"
  | "not_found"
  | "invalid_state"
  | "court_required"
  | "court_inactive"
  | "forbidden"
  | "invalid_amount"
  | "unknown";

type PostgrestLikeError = { code?: string; message?: string; hint?: string | null } | null | undefined;

const KNOWN: ReadonlySet<string> = new Set(["slot_taken", "not_found", "invalid_state", "court_required", "court_inactive", "forbidden", "invalid_amount"]);

export function parseDbError(error: PostgrestLikeError): { code: DbErrorCode; message: string } {
  if (!error) return { code: "unknown", message: "Ocurrió un error inesperado" };

  if (error.hint && KNOWN.has(error.hint)) {
    return { code: error.hint as DbErrorCode, message: error.message ?? "Ocurrió un error" };
  }
  if (error.code === "23P01") {
    return { code: "slot_taken", message: "Ese horario ya está ocupado en esa cancha" };
  }
  if (error.code === "42501") {
    return { code: "forbidden", message: "No tenés permiso para esta operación" };
  }
  return { code: "unknown", message: "Ocurrió un error inesperado. Probá de nuevo." };
}
