import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Info, Pencil, Trash2, TriangleAlert } from "lucide-react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { deletePriceRule } from "@/features/settings/actions";
import { PriceRuleForm } from "@/features/settings/price-rule-form";
import { WEEKDAY_ORDER, WEEKDAYS } from "@/features/settings/schemas";
import { requirePermission } from "@/lib/auth";
import { formatARS } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Precios" };

const SHORT_DAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export default function Page({ searchParams }: PageProps<"/configuracion/precios">) {
  return (
    <>
      <BackLink href="/configuracion">Configuración</BackLink>
      <PageHeader title="Precios" description="Precio de cada turno según horario, día y cancha" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Prices searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Prices({ searchParams }: Pick<PageProps<"/configuracion/precios">, "searchParams">) {
  await requirePermission("manageSettings");
  const { editar } = await searchParams;
  const supabase = await createClient();
  const [rulesRes, courtsRes, matrixRes] = await Promise.all([
    supabase
      .from("price_rules")
      .select("id, label, court_id, weekday, from_time, to_time, amount_cents, active")
      .order("from_time"),
    supabase.from("courts").select("id, name").eq("active", true).order("sort_order"),
    supabase.rpc("price_matrix"),
  ]);
  if (rulesRes.error) throw rulesRes.error;
  if (courtsRes.error) throw courtsRes.error;
  if (matrixRes.error) throw matrixRes.error;

  const rules = rulesRes.data;
  const courts = courtsRes.data;
  const courtName = new Map(courts.map((c) => [c.id, c.name]));
  const editing = typeof editar === "string" ? rules.find((r) => r.id === editar) : undefined;
  const missing = matrixRes.data.filter((m) => m.amount_cents === null).length;
  const times = [...new Set(matrixRes.data.map((m) => m.start_time))];

  return (
    <div className="grid gap-6">
      <Alert>
        <Info />
        <div className="grid gap-1">
          <p>Cada regla pone precio a los turnos que empiezan dentro de su franja.</p>
          <p className="text-muted-foreground">
            Si dos reglas aplican al mismo turno, gana la más específica: primero la de una cancha puntual, después la
            de un día puntual, después la franja más corta. Así podés tener un precio general y excepciones.
          </p>
        </div>
      </Alert>

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle>{editing ? "Editar precio" : "Nuevo precio"}</CardTitle>
          </CardHeader>
          <CardContent>
            <PriceRuleForm rule={editing} courts={courts} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Reglas cargadas</CardTitle>
          </CardHeader>
          <CardContent>
            {rules.length === 0 ? (
              <p className="text-muted-foreground text-sm">Todavía no hay precios cargados.</p>
            ) : (
              <ul className="divide-y">
                {rules.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-medium tabular-nums">
                        {formatARS(r.amount_cents)}
                        {r.label && <span className="text-muted-foreground font-normal">· {r.label}</span>}
                        {!r.active && <Badge variant="outline">Inactiva</Badge>}
                      </p>
                      <p className="text-muted-foreground text-sm">
                        {r.from_time.slice(0, 5)} a {r.to_time.slice(0, 5)} ·{" "}
                        {r.weekday === null ? "todos los días" : WEEKDAYS[r.weekday].toLowerCase()} ·{" "}
                        {r.court_id ? courtName.get(r.court_id) ?? "cancha fuera de servicio" : "todas las canchas"}
                      </p>
                    </div>
                    <Button asChild variant="ghost" size="icon" aria-label="Editar">
                      <Link href={`/configuracion/precios?editar=${r.id}`}>
                        <Pencil />
                      </Link>
                    </Button>
                    <form action={deletePriceRule}>
                      <input type="hidden" name="id" value={r.id} />
                      <Button type="submit" variant="ghost" size="icon" aria-label="Borrar">
                        <Trash2 className="text-destructive" />
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Así queda la grilla</CardTitle>
          <CardDescription>Precio de cada turno según las reglas activas y el horario actual.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          {missing > 0 && (
            <Alert variant="warning">
              <TriangleAlert />
              <span>
                Hay {missing} turnos sin precio (marcados con —). Al reservarlos vas a tener que cargar el precio a
                mano.
              </span>
            </Alert>
          )}
          {courts.map((court) => (
            <div key={court.id} className="grid gap-2">
              <p className="text-sm font-medium">{court.name}</p>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[40rem] text-sm tabular-nums">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Turno</th>
                      {WEEKDAY_ORDER.map((d) => (
                        <th key={d} className="px-3 py-2 text-right font-medium">
                          {SHORT_DAYS[d]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {times.map((time) => (
                      <tr key={time}>
                        <td className="px-3 py-2 font-medium">{time.slice(0, 5)}</td>
                        {WEEKDAY_ORDER.map((d) => {
                          const cell = matrixRes.data.find(
                            (m) => m.court_id === court.id && m.weekday === d && m.start_time === time,
                          );
                          return (
                            <td key={d} className="px-3 py-2 text-right whitespace-nowrap">
                              {cell?.amount_cents == null ? (
                                <span className="text-warning font-semibold">—</span>
                              ) : (
                                formatARS(cell.amount_cents).replace(/,00$/, "")
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
