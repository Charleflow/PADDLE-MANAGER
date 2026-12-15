import { Hammer } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Lugar reservado para un módulo que se construye en un paso posterior. */
export function ComingSoon({ step, features }: { step: number; features: string[] }) {
  return (
    <Card className="border-dashed">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Hammer className="text-muted-foreground size-4" />
          Se construye en el paso {step}
        </CardTitle>
        <CardDescription>Esto es lo que va a tener esta sección:</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="text-muted-foreground grid list-disc gap-1 pl-5 text-sm">
          {features.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
