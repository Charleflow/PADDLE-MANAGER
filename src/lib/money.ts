/**
 * El dinero se guarda como enteros en centavos de peso (ARS) para evitar
 * errores de redondeo, y se muestra con el formato argentino: $ 12.500,00
 */
const formatter = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatARS(cents: number): string {
  if (!Number.isInteger(cents)) throw new Error("El monto debe estar en centavos enteros");
  return formatter.format(cents / 100);
}

/**
 * Convierte lo que escribe una persona ("12.500", "12500,50", "$ 12.500,00")
 * a centavos. Devuelve null si no es un monto válido.
 */
export function parseARS(input: string): number | null {
  const cleaned = input.replace(/\$/g, "").replace(/\s/g, "");
  if (!/^-?\d{1,3}(\.\d{3})*(,\d{1,2})?$|^-?\d+(,\d{1,2})?$/.test(cleaned)) return null;
  const [intPart, decPart = ""] = cleaned.replace(/\./g, "").split(",");
  const negative = intPart.startsWith("-");
  const units = Math.abs(Number(intPart));
  const cents = Number(decPart.padEnd(2, "0"));
  const total = units * 100 + cents;
  return negative ? -total : total;
}
