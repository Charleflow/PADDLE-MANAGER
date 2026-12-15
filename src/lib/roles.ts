/**
 * Roles y permisos de la app. Las mismas reglas están en la base (RLS);
 * acá se usan para mostrar u ocultar opciones y dar mensajes claros.
 */
export const APP_ROLES = ["owner", "admin", "staff"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const ROLE_LABELS: Record<AppRole, string> = {
  owner: "Dueño",
  admin: "Administrador",
  staff: "Recepción",
};

export const PERMISSIONS = {
  /** Usuarios, canchas, horarios y precios. */
  manageSettings: ["owner"],
  /** Aprobar o rechazar solicitudes. */
  decideRequests: ["owner", "admin"],
  /** Cargar, cancelar reservas y bloquear horarios. */
  manageBookings: ["owner", "admin"],
  /** Cargar solicitudes y clientes, registrar pagos. */
  operateFrontDesk: ["owner", "admin", "staff"],
  /** Anular un pago cargado por error. */
  voidPayments: ["owner"],
  /** Ver ingresos y estadísticas. */
  viewStats: ["owner", "admin"],
} as const satisfies Record<string, readonly AppRole[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: AppRole, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly AppRole[]).includes(role);
}

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && (APP_ROLES as readonly string[]).includes(value);
}
