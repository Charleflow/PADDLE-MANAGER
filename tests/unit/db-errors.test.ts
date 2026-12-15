import { describe, expect, it } from "vitest";
import { parseDbError } from "@/lib/db-errors";

describe("parseDbError", () => {
  it("usa el mensaje y el código que manda la función SQL", () => {
    expect(
      parseDbError({ code: "P0001", message: "Ese horario ya está ocupado en esa cancha", hint: "slot_taken" }),
    ).toEqual({ code: "slot_taken", message: "Ese horario ya está ocupado en esa cancha" });
  });

  it("reconoce el choque de horarios aunque venga directo de la restricción", () => {
    expect(parseDbError({ code: "23P01", message: "conflicting key value violates exclusion constraint" }).code).toBe(
      "slot_taken",
    );
  });

  it("reconoce la falta de permisos", () => {
    expect(parseDbError({ code: "42501", message: "permission denied for table bookings" })).toEqual({
      code: "forbidden",
      message: "No tenés permiso para esta operación",
    });
  });

  it("no muestra mensajes técnicos desconocidos", () => {
    expect(parseDbError({ code: "XX000", message: "internal error at line 3" }).message).toBe(
      "Ocurrió un error inesperado. Probá de nuevo.",
    );
  });
});
