import { Suspense } from "react";
import { connection } from "next/server";
import { CalendarDays, CheckCircle2, CircleAlert, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BUSINESS_DEFAULTS } from "@/config/business";
import { formatLongDate, formatSlot, generateSlots, todayInBusinessTz } from "@/lib/dates";
import { isSupabaseConfigured } from "@/lib/env";
import { formatARS } from "@/lib/money";

/**
 * Página temporal del paso 0: confirma que la app corre, que los turnos se
 * calculan en hora de Jujuy y que los formatos argentinos funcionan.
 * En el paso 2 se reemplaza por la redirección al login o al dashboard.
 */
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <Badge variant="secondary">Paso 0 · Base del proyecto</Badge>
        <h1 className="text-3xl font-semibold tracking-tight">{BUSINESS_DEFAULTS.name}</h1>
        <p className="text-muted-foreground">
          Complejo de pádel en {BUSINESS_DEFAULTS.city} · {BUSINESS_DEFAULTS.courts.join(" y ")}
        </p>
      </header>

      <Suspense fallback={<Card className="h-64 animate-pulse" />}>
        <TodaySlots />
      </Suspense>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Formato de moneda</CardTitle>
            <CardDescription>Montos guardados en centavos</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold tabular-nums">{formatARS(1_250_000)}</CardContent>
        </Card>
        <Suspense fallback={<Card className="h-32 animate-pulse" />}>
          <SupabaseStatus />
        </Suspense>
      </div>
    </main>
  );
}

async function TodaySlots() {
  await connection(); // "hoy" se calcula en cada pedido, no al compilar
  const today = todayInBusinessTz();
  const slots = generateSlots(today, BUSINESS_DEFAULTS);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarDays className="size-5 text-primary" />
          Turnos de hoy
        </CardTitle>
        <CardDescription className="first-letter:uppercase">
          {slots[0] ? formatLongDate(slots[0].start) : today} · hora de Jujuy
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2 sm:grid-cols-5">
          {slots.map((slot) => (
            <li
              key={slot.start.toISOString()}
              className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm tabular-nums sm:flex-col sm:gap-1"
            >
              <Clock className="size-4 text-muted-foreground" />
              {formatSlot(slot)}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

async function SupabaseStatus() {
  await connection(); // lee variables de entorno en tiempo de ejecución
  const configured = isSupabaseConfigured();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Conexión a Supabase</CardTitle>
        <CardDescription>Variables de entorno</CardDescription>
      </CardHeader>
      <CardContent className="flex items-center gap-2 text-sm">
        {configured ? (
          <>
            <CheckCircle2 className="size-5 text-primary" /> Configurada
          </>
        ) : (
          <>
            <CircleAlert className="size-5 text-warning" /> Falta completar .env.local
          </>
        )}
      </CardContent>
    </Card>
  );
}
