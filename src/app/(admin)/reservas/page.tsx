import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Reservas" };

export default function Page() {
  return (
    <>
      <PageHeader title="Reservas" description="Reservas confirmadas, canceladas e historial" />
      <ComingSoon
        step={7}
        features={[
        "Listado con filtros por fecha, cancha y estado",
        "Carga manual de reservas",
        "Cancelación con motivo, sin perder el historial",
        "Bloqueo de horarios",
        ]}
      />
    </>
  );
}
