import { describe, expect, it } from "vitest";
import { newPasswordSchema, signInSchema } from "@/features/auth/schemas";
import { userAccessSchema } from "@/features/users/schemas";
import { safeNextPath } from "@/lib/redirects";
import { can, isAppRole } from "@/lib/roles";

describe("permisos por rol", () => {
  it("solo el dueño configura", () => {
    expect(can("owner", "manageSettings")).toBe(true);
    expect(can("admin", "manageSettings")).toBe(false);
    expect(can("staff", "manageSettings")).toBe(false);
  });

  it("admin y dueño deciden solicitudes y gestionan reservas; recepción no", () => {
    for (const p of ["decideRequests", "manageBookings"] as const) {
      expect(can("owner", p)).toBe(true);
      expect(can("admin", p)).toBe(true);
      expect(can("staff", p)).toBe(false);
    }
  });

  it("todo el personal opera el mostrador", () => {
    expect(can("staff", "operateFrontDesk")).toBe(true);
  });

  it("reconoce roles válidos", () => {
    expect(isAppRole("admin")).toBe(true);
    expect(isAppRole("superadmin")).toBe(false);
  });
});

describe("safeNextPath", () => {
  it.each([
    ["/agenda", "/agenda"],
    ["/clientes?q=ana", "/clientes?q=ana"],
    [undefined, "/dashboard"],
    ["", "/dashboard"],
    ["https://malicioso.com", "/dashboard"],
    ["//malicioso.com", "/dashboard"],
    ["/\\malicioso.com", "/dashboard"],
    ["/login", "/dashboard"],
    ["/auth/salir", "/dashboard"],
  ])("%s → %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});

describe("formularios de acceso", () => {
  it("normaliza el email del login", () => {
    const r = signInSchema.parse({ email: "  Admin@Padel.Local ", password: "x" });
    expect(r.email).toBe("admin@padel.local");
  });

  it("pide email válido y contraseña", () => {
    const r = signInSchema.safeParse({ email: "no-es-email", password: "" });
    expect(r.success).toBe(false);
  });

  it("exige 8 caracteres y que las contraseñas coincidan", () => {
    expect(newPasswordSchema.safeParse({ password: "corta", confirm: "corta" }).success).toBe(false);
    expect(newPasswordSchema.safeParse({ password: "larga-123", confirm: "otra-1234" }).success).toBe(false);
    expect(newPasswordSchema.safeParse({ password: "larga-123", confirm: "larga-123" }).success).toBe(true);
  });

  it("valida el cambio de rol", () => {
    const id = "00000000-0000-4000-a000-000000000002";
    expect(userAccessSchema.parse({ userId: id, role: "admin", active: "on" })).toEqual({
      userId: id,
      role: "admin",
      active: true,
    });
    expect(userAccessSchema.parse({ userId: id, role: "staff", active: null }).active).toBe(false);
    expect(userAccessSchema.safeParse({ userId: id, role: "root", active: "on" }).success).toBe(false);
  });
});
