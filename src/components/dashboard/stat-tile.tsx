import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: LucideIcon;
  tone?: "default" | "success" | "warning" | "destructive" | "info";
}) {
  const toneClass = {
    default: "bg-accent text-accent-foreground",
    success: "bg-success/12 text-success",
    warning: "bg-warning/15 text-warning",
    destructive: "bg-destructive/12 text-destructive",
    info: "bg-info/12 text-info",
  }[tone];

  return (
    <div className="flex animate-fade-in items-start justify-between gap-3 rounded-2xl border bg-card p-5 shadow-card transition-shadow hover:shadow-card-hover">
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className="tabular truncate text-2xl font-bold tracking-tight">{value}</span>
        {hint && <span className="truncate text-xs text-muted-foreground">{hint}</span>}
      </div>
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", toneClass)}>
        <Icon className="size-5" />
      </span>
    </div>
  );
}
