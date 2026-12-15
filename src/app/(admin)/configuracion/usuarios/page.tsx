import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAccessForm } from "@/features/users/user-access-form";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABELS } from "@/lib/roles";

export const metadata: Metadata = { title: "Usuarios" };

export default function Page() {
  return (
    <>
      <Link href="/configuracion" className="text-muted-foreground mb-3 inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" /> Configuración
      </Link>
      <PageHeader title="Usuarios y roles" description="Quién entra al sistema y qué puede hacer" />
      <Suspense fallback={<Skeleton className="h-64" />}>
        <UsersList />
      </Suspense>
    </>
  );
}

async function UsersList() {
  const me = await requirePermission("manageSettings");
  const supabase = await createClient();
  const { data: users, error } = await supabase
    .from("profiles")
    .select("id, full_name, role, active, created_at")
    .order("created_at");

  if (error) {
    return <Alert variant="destructive">No se pudieron cargar los usuarios.</Alert>;
  }

  return (
    <div className="grid gap-4">
      <Alert>
        <Info />
        <div className="grid gap-1">
          <p>
            <strong>Roles:</strong> {ROLE_LABELS.owner} (todo), {ROLE_LABELS.admin} (aprueba, cancela y bloquea),{" "}
            {ROLE_LABELS.staff} (agenda, clientes, solicitudes y pagos).
          </p>
          <p className="text-muted-foreground">
            Para sumar a alguien, crealo en el panel de Supabase (Authentication, Add user). Entra como{" "}
            {ROLE_LABELS.staff} y desde acá le cambiás el rol. Un usuario desactivado no puede entrar.
          </p>
        </div>
      </Alert>
      <Card className="gap-0 py-0">
        <ul className="divide-y">
          {users.map((u) => (
            <li key={u.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-medium">
                  {u.full_name || "Sin nombre"}
                  {u.id === me.id && <Badge variant="secondary">Vos</Badge>}
                  {!u.active && <Badge variant="outline">Desactivado</Badge>}
                </p>
                <p className="text-muted-foreground text-sm">{ROLE_LABELS[u.role]}</p>
              </div>
              <UserAccessForm userId={u.id} role={u.role} active={u.active} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
