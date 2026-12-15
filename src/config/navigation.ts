import type { Permission } from "@/lib/roles";

/** Íconos disponibles para el menú (se resuelven en el cliente). */
export type NavIcon =
  | "dashboard"
  | "agenda"
  | "requests"
  | "bookings"
  | "customers"
  | "payments"
  | "stats"
  | "settings";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  /** Permiso necesario para verlo. Sin permiso = todo el personal. */
  permission?: Permission;
  /** Aparece en la barra inferior del celular. */
  mobilePrimary?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Inicio", icon: "dashboard", mobilePrimary: true },
  { href: "/agenda", label: "Agenda", icon: "agenda", mobilePrimary: true },
  { href: "/solicitudes", label: "Solicitudes", icon: "requests", mobilePrimary: true },
  { href: "/reservas", label: "Reservas", icon: "bookings" },
  { href: "/clientes", label: "Clientes", icon: "customers", mobilePrimary: true },
  { href: "/pagos", label: "Pagos", icon: "payments" },
  { href: "/estadisticas", label: "Estadísticas", icon: "stats", permission: "viewStats" },
  { href: "/configuracion", label: "Configuración", icon: "settings", permission: "manageSettings" },
];
