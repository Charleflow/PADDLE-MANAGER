import { Suspense } from "react";
import type { Metadata } from "next";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CourtForm } from "@/features/settings/court-form";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Canchas" };

export default function Page() {
  return (
    <>
      <BackLink href="/configuracion">Configuración</BackLink>
      <PageHeader
        title="Canchas"
        description="Una cancha fuera de servicio no aparece en la agenda ni acepta reservas nuevas"
      />
      <Suspense fallback={<Skeleton className="h-64" />}>
        <Courts />
      </Suspense>
    </>
  );
}

async function Courts() {
  await requirePermission("manageSettings");
  const supabase = await createClient();
  const { data: courts, error } = await supabase
    .from("courts")
    .select("id, name, sort_order, active")
    .order("sort_order")
    .order("name");
  if (error) throw error;

  return (
    <div className="grid gap-4">
      {courts.map((court) => (
        <Card key={court.id}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {court.name}
              {!court.active && <Badge variant="outline">Fuera de servicio</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CourtForm court={court} />
          </CardContent>
        </Card>
      ))}
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle>Nueva cancha</CardTitle>
          <CardDescription>Las canchas no se borran, para no perder el historial: se ponen fuera de servicio.</CardDescription>
        </CardHeader>
        <CardContent>
          <CourtForm nextOrder={(courts.at(-1)?.sort_order ?? 0) + 1} />
        </CardContent>
      </Card>
    </div>
  );
}
