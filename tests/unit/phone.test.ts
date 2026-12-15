import { describe, expect, it } from "vitest";
import { formatPhone, normalizePhone } from "@/lib/phone";

describe("normalizePhone", () => {
  it.each([
    ["0388 15-412-3456", "+5493884123456"],
    ["388 412 3456", "+5493884123456"],
    ["+54 9 388 412-3456", "+5493884123456"],
    ["5493884123456", "+5493884123456"],
  ])("normaliza %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it("rechaza números inválidos", () => {
    expect(normalizePhone("123")).toBeNull();
    expect(normalizePhone("hola")).toBeNull();
  });
});

describe("formatPhone", () => {
  it("muestra el número en formato legible", () => {
    expect(formatPhone("+5493884123456")).toBe("+54 9 388 412 3456");
  });
});
