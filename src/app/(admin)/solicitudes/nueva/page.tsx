import { Suspense } from "react";
import type { Metadata } from "next";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { NewRequestForm } from "@/features/requests/new-request-form";
import { getNewRequestContext } from "@/features/requests/queries";
import { requirePermission } from "@/lib/auth";
import { todayInBusinessTz } from "@/lib/dates";
import { getInboxMessage } from "@/features/whatsapp/queries";

export const metadata: Metadata = { title: "Nueva solicitud" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export default function Page({ searchParams }: PageProps<"/solicitudes/nueva">) {
  return (
    <>
      <BackLink href="/solicitudes">Solicitudes</BackLink>
      <PageHeader
        title="Nueva solicitud"
        description="Cargá un pedido que llegó por WhatsApp, teléfono o en persona"
      />
      <Card>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-80" />}>
            <Form searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/solicitudes/nueva">, "searchParams">) {
  await requirePermission("operateFrontDesk");
  const { cliente, fecha, mensaje } = await searchParams;
  const message = typeof mensaje === "string" && UUID.test(mensaje) ? await getInboxMessage(mensaje) : null;
  const customerId =
    typeof cliente === "string" && UUID.test(cliente) ? cliente : (message?.customerId ?? null);
  const ctx = await getNewRequestContext(customerId);
  const now = new Date();
  const today = todayInBusinessTz(now);
  const initialDate = typeof fecha === "string" && ISO_DATE.test(fecha) && fecha >= today ? fecha : today;
  return (
    <NewRequestForm
      schedule={ctx.schedule}
      courts={ctx.courts}
      customer={ctx.customer}
      today={today}
      now={now.getTime()}
      initialDate={initialDate}
      message={message}
    />
  );
}
