import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { requirePermission } from "@/lib/auth";
import type { Permission } from "@/lib/roles";

/**
 * Muestra su contenido solo si el usuario tiene el permiso; si no, lo
 * devuelve al inicio con un aviso. Las tablas igual están protegidas por RLS.
 */
export function Guarded({ permission, children }: { permission: Permission; children: React.ReactNode }) {
  return (
    <Suspense fallback={<Skeleton className="h-48" />}>
      <Check permission={permission}>{children}</Check>
    </Suspense>
  );
}

async function Check({ permission, children }: { permission: Permission; children: React.ReactNode }) {
  await requirePermission(permission);
  return <>{children}</>;
}
