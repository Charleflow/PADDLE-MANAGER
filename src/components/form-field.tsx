import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = React.ComponentProps<typeof Input> & {
  label: string;
  name: string;
  errors?: string[];
};

/** Campo de formulario con etiqueta y mensaje de error accesible. */
export function FormField({ label, name, errors, id, ...props }: Props) {
  const inputId = id ?? name;
  const errorId = `${inputId}-error`;
  const hasError = Boolean(errors?.length);
  return (
    <div className="grid gap-2">
      <Label htmlFor={inputId}>{label}</Label>
      <Input
        id={inputId}
        name={name}
        aria-invalid={hasError || undefined}
        aria-describedby={hasError ? errorId : undefined}
        {...props}
      />
      {hasError && (
        <p id={errorId} className="text-destructive text-sm">
          {errors![0]}
        </p>
      )}
    </div>
  );
}
