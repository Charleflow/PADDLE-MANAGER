import { describe, expect, it } from "vitest";
import { customerSchema, parseCustomerSearch } from "@/features/customers/schemas";

describe("customerSchema", () => {
  it("normaliza el teléfono a formato de WhatsApp", () => {
    const r = customerSchema.parse({ id: "", fullName: " Ana Gómez ", phone: "0388 15-412-3456", email: "", notes: "" });
    expect(r).toEqual({ id: null, fullName: "Ana Gómez", phone: "+5493884123456", email: null, notes: null });
  });

  it("permite clientes sin teléfono", () => {
    expect(customerSchema.parse({ fullName: "Sin Tel", phone: "" }).phone).toBeNull();
  });

  it("rechaza teléfono y email inválidos y nombres de una letra", () => {
    const r = customerSchema.safeParse({ fullName: "A", phone: "123", email: "x" });
    expect(r.success).toBe(false);
    if (!r.success) {
      const paths = r.error.issues.map((i) => i.path[0]);
      expect(paths).toEqual(expect.arrayContaining(["fullName", "phone", "email"]));
    }
  });
});

describe("parseCustomerSearch", () => {
  it("separa texto y dígitos", () => {
    expect(parseCustomerSearch("388 412")).toEqual({ text: "388 412", digits: "388412" });
    expect(parseCustomerSearch("martina")).toEqual({ text: "martina", digits: null });
  });

  it("quita caracteres que romperían el filtro", () => {
    expect(parseCustomerSearch("ana,(x)%*")).toEqual({ text: "ana x", digits: null });
  });

  it("ignora búsquedas vacías", () => {
    expect(parseCustomerSearch("   ")).toBeNull();
    expect(parseCustomerSearch(undefined)).toBeNull();
  });
});
