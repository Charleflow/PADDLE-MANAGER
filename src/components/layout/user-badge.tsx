import { cn } from "@/lib/utils";

export type ShellUser = { fullName: string; roleLabel: string };

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function UserBadge({ user, className }: { user: ShellUser; className?: string }) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <span className="bg-accent text-accent-foreground grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold">
        {initials(user.fullName)}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{user.fullName}</span>
        <span className="text-muted-foreground block truncate text-xs">{user.roleLabel}</span>
      </span>
    </div>
  );
}
