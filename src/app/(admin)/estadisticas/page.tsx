import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { addDays } from "@/features/agenda/calendar";
import { PAYMENT_METHOD } from "@/features/customers/labels";
import { ColumnChart } from "@/features/stats/column-chart";
import { periodRange, type PeriodKey } from "@/features/stats/compute";
import { getStats } from "@/features/stats/queries";
import { requirePermission } from "@/lib/auth";
import { formatShortDate, todayInBusinessTz } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Estadísticas" };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const PRESETS: { key: PeriodKey; label: string }[] = [
  { key: "7d", label: "Últimos 7 días" },
  { key: "30d", label: "Últimos 30 días" },
  { key: "mes", label: "Este mes" },
  { key: "mes-anterior", label: "Mes anterior" },
];
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const pct = (v: number | null) => (v === null ? "—" : `${v.toLocaleString("es-AR", { maximumFractionDigits: 1 })} %`);
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const weekdayName = (d: string) =>
  new Intl.DateTimeFormat("es-AR", { weekday: "long", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

export default function Page({ searchParams }: PageProps<"/estadisticas">) {
  return (
    <>
      <PageHeader title="Estadísticas" description="Ocupación e ingresos por período y cancha" />
      <Suspense fallback={<Skeleton className="h-[40rem]" />}>
        <Stats searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Stats({ searchParams }: Pick<PageProps<"/estadisticas">, "searchParams">) {
  await requirePermission("viewStats");
  const params = await searchParams;
  const today = todayInBusinessTz(new Date());
  const preset = PRESETS.find((p) => p.key === params.periodo)?.key;
  let [from, to] = periodRange(preset ?? "mes", today);
  const custom = !preset && typeof params.desde === "string" && typeof params.hasta === "string";
  if (custom && ISO_DATE.test(String(params.desde)) && ISO_DATE.test(String(params.hasta))) {
    [from, to] = [String(params.desde), String(params.hasta)].sort();
    if (addDays(from, 366) < to) to = addDays(from, 366);
  }
  const active = custom ? null : (preset ?? "mes");
  const s = await getStats(from, to);
  const { summary } = s;

  const kpis = [
    { label: "Ocupación", value: pct(summary.occupancyPct), hint: "turnos reservados sobre los disponibles" },
    { label: "Cobrado neto", value: formatARS(summary.net), hint: `${formatARS(summary.refunds)} devueltos` },
    { label: "Reservas", value: String(summary.reservations), hint: `valor ${formatARS(summary.bookedValue)}` },
    { label: "Precio promedio", value: summary.avgPrice === null ? "—" : formatARS(summary.avgPrice), hint: "por turno" },
    { label: "Cancelaciones", value: String(summary.cancelled), hint: `${pct(summary.cancelledPct)} de las reservas` },
    { label: "No vinieron", value: String(summary.noShows), hint: "marcadas por recepción" },
  ];
  const maxHeat = Math.max(...s.heatmap.flat().map((c) => c.pct ?? 0), 1);
  const maxMethod = Math.max(...s.perMethod.map((m) => m.netCents), 1);

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <nav className="flex flex-wrap gap-1" aria-label="Período">
          {PRESETS.map((p) => (
            <Button key={p.key} asChild size="sm" variant={active === p.key ? "default" : "outline"}>
              <Link href={p.key === "mes" ? "/estadisticas" : `/estadisticas?periodo=${p.key}`}>{p.label}</Link>
            </Button>
          ))}
        </nav>
        <form action="/estadisticas" className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">Desde</span>
            <Input type="date" name="desde" defaultValue={from} className="w-40" />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">Hasta</span>
            <Input type="date" name="hasta" defaultValue={to} className="w-40" />
          </label>
          <Button type="submit" size="sm" variant={custom ? "default" : "outline"} className="h-10">
            Ver
          </Button>
        </form>
      </div>
      <p className="text-muted-foreground -mt-3 text-sm">
        Del {formatShortDate(new Date(`${from}T12:00:00-03:00`))} al {formatShortDate(new Date(`${to}T12:00:00-03:00`))}.
        Incluye reservas futuras ya confirmadas; los cobros son los registrados en esos días.
      </p>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {kpis.map((k) => (
          <Card key={k.label} className="min-w-0 gap-1 p-4">
            <p className="text-muted-foreground text-xs">{k.label}</p>
            <p className="text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{k.value}</p>
            <p className="text-muted-foreground truncate text-xs">{k.hint}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle>Ocupación por día</CardTitle>
            <CardDescription>Porcentaje de turnos reservados, todas las canchas</CardDescription>
          </CardHeader>
          <CardContent>
            <ColumnChart
              ariaLabel="Ocupación por día"
              fixedMax={100}
              unit="percent"
              data={s.perDay.map((d) => ({
                key: d.day,
                label: `${weekdayName(d.day)} ${dm(d.day)}`,
                tick: d.day.slice(8, 10),
                value: d.occupancyPct,
                display: pct(d.occupancyPct),
              }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Cobrado por día</CardTitle>
            <CardDescription>Neto de devoluciones, sin pagos anulados</CardDescription>
          </CardHeader>
          <CardContent>
            <ColumnChart
              ariaLabel="Cobrado por día"
              unit="money"
              data={s.perDay.map((d) => ({
                key: d.day,
                label: `${weekdayName(d.day)} ${dm(d.day)}`,
                tick: d.day.slice(8, 10),
                value: Math.max(d.netCents, 0),
                display: formatARS(d.netCents),
              }))}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Qué horarios se llenan</CardTitle>
          <CardDescription>Porcentaje de turnos reservados por día de la semana y hora de inicio</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[28rem] border-separate border-spacing-0.5 text-center text-xs tabular-nums">
            <thead>
              <tr>
                <th className="w-12" />
                {s.times.map((t) => (
                  <th key={t} scope="col" className="text-muted-foreground pb-1 font-medium">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.heatmap.map((row, w) => (
                <tr key={w}>
                  <th scope="row" className="text-muted-foreground pr-2 text-left font-medium">
                    {WEEKDAYS[w]}
                  </th>
                  {row.map((c) => {
                    const level = c.pct === null ? 0 : c.pct / maxHeat;
                    return (
                      <td
                        key={c.time}
                        title={c.pct === null ? "Sin días de este tipo en el período" : `${WEEKDAYS[w]} ${c.time}: ${c.count} reservas (${c.pct} %)`}
                        className={cn("h-9 rounded-[4px]", c.pct === null ? "bg-muted/40 text-muted-foreground" : level > 0.72 ? "text-primary-foreground" : "")}
                        style={c.pct === null ? undefined : { backgroundColor: `color-mix(in oklch, var(--primary) ${Math.round(8 + level * 82)}%, var(--card))` }}
                      >
                        {c.pct === null ? "—" : `${c.pct}%`}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle>Por cancha</CardTitle>
            <CardDescription>Ocupación y valor de las reservas</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {s.perCourt.map((c) => (
              <div key={c.id} className="grid gap-1.5 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="font-medium">{c.name}</span>
                  <span className="tabular-nums">{pct(c.occupancyPct)}</span>
                </div>
                <div className="bg-muted h-2 overflow-hidden rounded-full">
                  <div className="bg-primary h-full rounded-full" style={{ width: `${c.occupancyPct ?? 0}%` }} />
                </div>
                <p className="text-muted-foreground text-xs">
                  {c.reservations} reservas · {formatARS(c.bookedValue)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Por medio de pago</CardTitle>
            <CardDescription>Cobrado neto en el período</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {s.perMethod.length === 0 && <p className="text-muted-foreground text-sm">Sin cobros en el período.</p>}
            {s.perMethod.map((m) => (
              <div key={m.method} className="grid gap-1.5 text-sm">
                <div className="flex justify-between gap-2">
                  <span>{PAYMENT_METHOD[m.method as keyof typeof PAYMENT_METHOD] ?? m.method}</span>
                  <span className="font-medium tabular-nums">{formatARS(m.netCents)}</span>
                </div>
                <div className="bg-muted h-2 overflow-hidden rounded-full">
                  <div className="bg-primary h-full rounded-full" style={{ width: `${Math.max(0, (m.netCents / maxMethod) * 100)}%` }} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Clientes frecuentes</CardTitle>
            <CardDescription>Más reservas en el período</CardDescription>
          </CardHeader>
          <CardContent>
            {s.topCustomers.length === 0 ? (
              <p className="text-muted-foreground text-sm">Sin reservas en el período.</p>
            ) : (
              <ol className="grid gap-2 text-sm">
                {s.topCustomers.map((c, i) => (
                  <li key={c.id} className="flex items-center justify-between gap-2">
                    <Link href={`/clientes/${c.id}`} className="min-w-0 truncate hover:underline">
                      <span className="text-muted-foreground mr-2 tabular-nums">{i + 1}.</span>
                      {c.name}
                    </Link>
                    <span className="text-muted-foreground shrink-0 tabular-nums">
                      {c.reservations} · {formatARS(c.value)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <details className="bg-card rounded-xl border p-4 text-sm">
        <summary className="cursor-pointer font-medium">Ver los datos por día en una tabla</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left tabular-nums">
            <thead className="text-muted-foreground text-xs">
              <tr>
                <th className="py-1 font-medium">Día</th>
                <th className="py-1 text-right font-medium">Ocupación</th>
                <th className="py-1 text-right font-medium">Cobrado neto</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {s.perDay.map((d) => (
                <tr key={d.day}>
                  <td className="py-1.5 first-letter:uppercase">
                    {weekdayName(d.day)} {dm(d.day)}
                  </td>
                  <td className="py-1.5 text-right">{pct(d.occupancyPct)}</td>
                  <td className="py-1.5 text-right">{formatARS(d.netCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
