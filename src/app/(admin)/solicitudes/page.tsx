import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Solicitudes" };

export default function Page() {
  return (
    <>
      <PageHeader title="Solicitudes" description="Pedidos de reserva pendientes de aprobación" />
      <ComingSoon
        step={6}
        features={[
        "Bandeja de solicitudes pendientes, ordenadas por fecha del turno",
        "Disponibilidad real del horario en cada solicitud",
        "Aprobar eligiendo cancha y precio, o rechazar con motivo",
        "Botón para avisar al cliente por WhatsApp",
        ]}
      />
    </>
  );
}
