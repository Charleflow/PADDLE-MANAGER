import { Logo } from "@/components/brand/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-8 px-4 py-10">
      <Logo className="text-lg" />
      <div className="w-full max-w-sm">{children}</div>
      <p className="text-muted-foreground text-xs">San Salvador de Jujuy</p>
    </main>
  );
}
