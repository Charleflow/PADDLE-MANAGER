import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Search, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PAGE_SIZE, searchCustomers } from "@/features/customers/queries";
import { formatShortDate, formatTime } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { formatPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "Clientes" };

export default function Page({ searchParams }: PageProps<"/clientes">) {
  return (
    <>
      <PageHeader
        title="Clientes"
        description="Datos de contacto e historial de cada cliente"
        actions={
          <Button asChild>
            <Link href="/clientes/nuevo">
              <Plus /> Nuevo cliente
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <CustomerList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function CustomerList({ searchParams }: Pick<PageProps<"/clientes">, "searchParams">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const page = Math.max(0, Number.parseInt(String(params.pagina ?? "1"), 10) - 1 || 0);
  const { customers, total } = await searchCustomers(q, page);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => `/clientes?${new URLSearchParams({ ...(q && { q }), pagina: String(p + 1) })}`;

  return (
    <div className="grid gap-4">
      <form action="/clientes" className="flex gap-2" role="search">
        <div className="relative flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            name="q"
            defaultValue={q}
            placeholder="Buscar por nombre o teléfono"
            aria-label="Buscar por nombre o teléfono"
            className="pl-9"
          />
        </div>
        <Button type="submit" variant="outline">
          Buscar
        </Button>
      </form>

      <p className="text-muted-foreground text-sm">
        {total === 0
          ? q
            ? `Nadie coincide con “${q}”.`
            : "Todavía no hay clientes."
          : `${total} ${total === 1 ? "cliente" : "clientes"}${q ? ` para “${q}”` : ""}`}
      </p>

      {customers.length === 0 ? (
        <Card className="text-muted-foreground flex flex-col items-center gap-2 p-10 text-center text-sm">
          <Users className="size-8" />
          {q ? (
            <Link href="/clientes" className="underline underline-offset-4">
              Ver todos los clientes
            </Link>
          ) : (
            "Los clientes se crean acá o al cargar una solicitud."
          )}
        </Card>
      ) : (
        <Card className="gap-0 divide-y p-0">
          {customers.map((c) => (
            <Link
              key={c.id}
              href={`/clientes/${c.id}`}
              className="hover:bg-muted/50 grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_11rem_13rem_15rem] sm:items-center sm:gap-4"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{c.full_name}</p>
                <p className="text-muted-foreground text-sm sm:hidden">
                  {c.phone_e164 ? formatPhone(c.phone_e164) : "Sin teléfono"}
                </p>
              </div>
              <p className="text-muted-foreground hidden text-sm tabular-nums sm:block">
                {c.phone_e164 ? formatPhone(c.phone_e164) : "Sin teléfono"}
              </p>
              <p className="text-muted-foreground text-sm">
                {c.next_booking_at
                  ? `Próxima: ${formatShortDate(new Date(c.next_booking_at))} ${formatTime(new Date(c.next_booking_at))}`
                  : `${c.bookings_count ?? 0} ${c.bookings_count === 1 ? "reserva" : "reservas"}`}
              </p>
              <div className="flex flex-wrap gap-1 sm:justify-end">
                {(c.pending_requests ?? 0) > 0 && <Badge variant="warning">Solicitud</Badge>}
                {(c.due_cents ?? 0) > 0 && <Badge variant="outline">Debe {formatARS(c.due_cents!)}</Badge>}
              </div>
            </Link>
          ))}
        </Card>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="Páginas">
          {page > 0 ? (
            <Button asChild variant="outline" size="sm">
              <Link href={href(page - 1)}>
                <ChevronLeft /> Anterior
              </Link>
            </Button>
          ) : (
            <span />
          )}
          <span className="text-muted-foreground">
            Página {page + 1} de {pages}
          </span>
          {page + 1 < pages ? (
            <Button asChild variant="outline" size="sm">
              <Link href={href(page + 1)}>
                Siguiente <ChevronRight />
              </Link>
            </Button>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
