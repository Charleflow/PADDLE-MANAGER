import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Clock, LandPlot, MessageCircle, Tag, UserCog } from "lucide-react";
import { Guarded } from "@/components/layout/guarded";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "Configuración" };

const SECTIONS = [
  { href: "/configuracion/usuarios", title: "Usuarios y roles", description: "Quién entra al sistema y qué puede hacer", icon: UserCog, ready: true },
  { href: "/configuracion/canchas", title: "Canchas", description: "Nombre, orden y canchas fuera de servicio", icon: LandPlot, ready: true },
  { href: "/configuracion/horarios", title: "Horarios y turnos", description: "Apertura, cierre y duración de los turnos", icon: Clock, ready: true },
  { href: "/configuracion/precios", title: "Precios", description: "Precio por turno según horario, día y cancha", icon: Tag, ready: true },
  { href: "/configuracion/whatsapp", title: "WhatsApp", description: "Conexión con WhatsApp Cloud API y plantillas", icon: MessageCircle, ready: true },
];

export default function Page() {
  return (
    <>
      <PageHeader title="Configuración" description="Solo el dueño puede ver y cambiar esta sección" />
      <Guarded permission="manageSettings">
        <div className="grid gap-3 sm:grid-cols-2">
          {SECTIONS.map(({ href, title, description, icon: Icon, ready }) => {
            const content = (
              <Card className="flex-row items-center gap-4 px-5 py-4">
                <Icon className="text-primary size-5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{title}</p>
                  <p className="text-muted-foreground text-sm">{description}</p>
                </div>
                {ready ? <ChevronRight className="text-muted-foreground size-4" /> : <Badge variant="secondary">Paso 3</Badge>}
              </Card>
            );
            return href ? (
              <Link key={title} href={href} className="hover:[&>div]:border-primary/40 rounded-xl">
                {content}
              </Link>
            ) : (
              <div key={title} className="opacity-70">
                {content}
              </div>
            );
          })}
        </div>
      </Guarded>
    </>
  );
}
