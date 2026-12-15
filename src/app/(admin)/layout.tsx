import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { AppSidebarNav } from "@/components/layout/app-sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { Skeleton } from "@/components/ui/skeleton";
import { NAV_ITEMS } from "@/config/navigation";
import { getCurrentUser } from "@/lib/auth";
import { can, ROLE_LABELS } from "@/lib/roles";

/**
 * Estructura de todas las pantallas internas. El marco se muestra al
 * instante; el menú (que depende del rol del usuario) llega enseguida.
 */
export default function AdminLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-1">
      <aside className="bg-card fixed inset-y-0 left-0 hidden w-60 flex-col border-r md:flex">
        <Link href="/dashboard" className="px-6 py-5">
          <Logo />
        </Link>
        <Suspense fallback={<NavSkeleton />}>
          <DesktopNav />
        </Suspense>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col md:pl-60">
        <header className="bg-card/95 sticky top-0 z-30 flex h-14 items-center border-b px-4 backdrop-blur md:hidden">
          <Link href="/dashboard">
            <Logo />
          </Link>
        </header>
        <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pt-6 pb-24 md:px-8 md:pb-10">{children}</main>
      </div>

      <Suspense fallback={null}>
        <PhoneNav />
      </Suspense>
    </div>
  );
}

async function getShellData() {
  const user = await getCurrentUser();
  return {
    items: NAV_ITEMS.filter((item) => !item.permission || can(user.role, item.permission)),
    shellUser: { fullName: user.fullName, roleLabel: ROLE_LABELS[user.role] },
  };
}

async function DesktopNav() {
  const { items, shellUser } = await getShellData();
  return <AppSidebarNav items={items} user={shellUser} signOut={<SignOutButton />} />;
}

async function PhoneNav() {
  const { items, shellUser } = await getShellData();
  return <MobileNav items={items} user={shellUser} signOut={<SignOutButton />} />;
}

function NavSkeleton() {
  return (
    <div className="grid gap-2 px-3">
      {Array.from({ length: 7 }, (_, i) => (
        <Skeleton key={i} className="h-9" />
      ))}
    </div>
  );
}
