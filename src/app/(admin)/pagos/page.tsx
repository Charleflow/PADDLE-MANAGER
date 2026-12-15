import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Pagos" };

export default function Page() {
  return (
    <>
      <PageHeader title="Pagos" description="Señas, saldos y devoluciones" />
      <ComingSoon
        step={8}
        features={[
        "Registro de señas, saldos y devoluciones por reserva",
        "Medios de pago: efectivo, transferencia, Mercado Pago, tarjeta",
        "Saldo pendiente de cada reserva",
        "Caja del día",
        ]}
      />
    </>
  );
}
