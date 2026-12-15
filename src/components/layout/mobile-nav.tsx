"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { KeyRound, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { NavItem } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { isActive } from "./app-sidebar";
import { NavIcon } from "./nav-icon";
import { UserBadge, type ShellUser } from "./user-badge";

/** Barra inferior para celular: accesos principales + "Más" con el resto. */
export function MobileNav({
  items,
  user,
  signOut,
}: {
  items: NavItem[];
  user: ShellUser;
  signOut: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const primary = items.filter((i) => i.mobilePrimary);
  const moreActive = !primary.some((i) => isActive(pathname, i.href));

  const tab = "flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium";

  return (
    <nav
      aria-label="Principal"
      className="bg-card/95 fixed inset-x-0 bottom-0 z-40 flex border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {primary.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(tab, active ? "text-primary" : "text-muted-foreground")}
          >
            <NavIcon name={item.icon} className="size-5" />
            {item.label}
          </Link>
        );
      })}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger className={cn(tab, moreActive ? "text-primary" : "text-muted-foreground")}>
          <Menu className="size-5" aria-hidden />
          Más
        </SheetTrigger>
        <SheetContent side="bottom" className="px-4 pt-5">
          <SheetTitle>Menú</SheetTitle>
          <SheetDescription className="sr-only">Todas las secciones de Padel Manager</SheetDescription>
          <ul className="grid grid-cols-3 gap-2">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-lg border p-3 text-xs font-medium",
                    isActive(pathname, item.href) ? "border-primary/40 bg-accent" : "bg-card",
                  )}
                >
                  <NavIcon name={item.icon} className="size-5" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="grid gap-1 border-t pt-3 pb-3">
            <UserBadge user={user} className="px-2 py-1" />
            <Link
              href="/cuenta/contrasena"
              onClick={() => setOpen(false)}
              className="text-muted-foreground flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium"
            >
              <KeyRound className="size-4" />
              Cambiar contraseña
            </Link>
            {signOut}
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
