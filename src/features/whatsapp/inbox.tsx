import Link from "next/link";
import { Check, MessageCircle, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatShortDate, formatTime } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { markHandled } from "./actions";
import type { InboxMessage } from "./queries";

/** Bandeja de mensajes de WhatsApp sin atender. */
export function Inbox({ messages, configured }: { messages: InboxMessage[]; configured: boolean }) {
  if (messages.length === 0) {
    return (
      <Card className="text-muted-foreground flex flex-col items-center gap-2 p-10 text-center text-sm">
        <MessageCircle className="size-8" />
        {configured ? (
          "No hay mensajes sin atender."
        ) : (
          <>
            <span>Acá van a aparecer los mensajes que lleguen al WhatsApp del complejo.</span>
            <span>Todavía no está conectado: el dueño lo configura en Configuración › WhatsApp.</span>
          </>
        )}
      </Card>
    );
  }

  return (
    <div className="grid gap-3">
      <p className="text-muted-foreground text-sm">
        {messages.length} {messages.length === 1 ? "mensaje sin atender" : "mensajes sin atender"}. Cargá la solicitud o
        marcalo como atendido si no era un pedido de turno.
      </p>
      {messages.map((m) => {
        const received = new Date(m.receivedAt);
        return (
          <Card key={m.id} className="gap-3 px-4 py-4 sm:px-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="min-w-0 font-medium">
                {m.customer ? (
                  <Link href={`/clientes/${m.customer.id}`} className="hover:underline">
                    {m.customer.full_name}
                  </Link>
                ) : (
                  (m.profileName ?? "Número nuevo")
                )}
                <span className="text-muted-foreground ml-2 text-sm font-normal">{formatPhone(m.phone)}</span>
              </p>
              <p className="text-muted-foreground text-xs">
                {formatShortDate(received)} {formatTime(received)}
              </p>
            </div>
            <p className="bg-muted/50 rounded-md px-3 py-2 text-sm whitespace-pre-line">{m.body}</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm">
                <Link href={`/solicitudes/nueva?mensaje=${m.id}`}>
                  <Plus /> Cargar solicitud
                </Link>
              </Button>
              <form action={markHandled}>
                <input type="hidden" name="id" value={m.id} />
                <Button type="submit" size="sm" variant="outline">
                  <Check /> Marcar atendido
                </Button>
              </form>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
