import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Agenda" };

export default function Page() {
  return (
    <>
      <PageHeader title="Agenda" description="Turnos de las dos canchas por día, semana y mes" />
      <ComingSoon
        step={4}
        features={[
        "Vista diaria con Cancha 1 y Cancha 2 en columnas (pestañas en celular)",
        "Vista semanal y mensual con ocupación",
        "Navegación por fecha y botón Hoy",
        "Cargar una reserva o bloquear un horario tocando un turno libre",
        ]}
      />
    </>
  );
}
