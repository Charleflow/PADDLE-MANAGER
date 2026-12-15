"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { KeyRound } from "lucide-react";
import type { NavItem } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";
import { UserBadge, type ShellUser } from "./user-badge";

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppSidebarNav({
  items,
  user,
  signOut,
}: {
  items: NavItem[];
  user: ShellUser;
  signOut: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <>
      <nav aria-label="Principal" className="flex-1 overflow-y-auto px-3">
        <ul className="grid gap-1">
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <NavIcon name={item.icon} className="size-4" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="grid gap-1 border-t p-3">
        <UserBadge user={user} className="px-2 py-2" />
        <Link
          href="/cuenta/contrasena"
          className="text-muted-foreground hover:bg-muted hover:text-foreground flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium"
        >
          <KeyRound className="size-4" />
          Cambiar contraseña
        </Link>
        {signOut}
      </div>
    </>
  );
}
