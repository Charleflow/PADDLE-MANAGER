import { describe, expect, it } from "vitest";
import { formatARS, parseARS } from "@/lib/money";

// Intl usa espacios especiales (no separables) entre "$" y el número.
const plain = (s: string) => s.replace(/\s/g, " ");

describe("formatARS", () => {
  it("formatea centavos como pesos argentinos", () => {
    expect(plain(formatARS(1_250_000))).toBe("$ 12.500,00");
    expect(plain(formatARS(3_000_050))).toBe("$ 30.000,50");
    expect(plain(formatARS(0))).toBe("$ 0,00");
  });

  it("rechaza montos que no son centavos enteros", () => {
    expect(() => formatARS(10.5)).toThrow();
  });
});

describe("parseARS", () => {
  it.each([
    ["12.500", 1_250_000],
    ["12500", 1_250_000],
    ["12.500,5", 1_250_050],
    ["$ 12.500,00", 1_250_000],
    ["0,99", 99],
    ["-5.000", -500_000],
  ])("convierte %s en %i centavos", (input, expected) => {
    expect(parseARS(input)).toBe(expected);
  });

  it.each(["", "abc", "12,500.00", "1.2.3", "12,345"])("rechaza %s", (input) => {
    expect(parseARS(input)).toBeNull();
  });
});
