import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function categoryLabel(category: string) {
  if (category === "seo" || category === "ssl") return category.toUpperCase();
  return category.charAt(0).toUpperCase() + category.slice(1);
}

const neutral = "bg-muted text-muted-foreground border-transparent";
const positive = "bg-primary/5 text-primary border-primary/15";
const critical = "bg-destructive/5 text-destructive border-destructive/20";
const pending = "bg-amber-50 text-amber-900 border-amber-200";

const severities: Record<string, string> = {
  critical,
  high: "bg-orange-50 text-orange-900 border-orange-200",
  medium: pending,
  low: "bg-stone-100 text-stone-700 border-stone-200",
};

interface SeverityBadgeProps {
  severity?: string | null;
  size?: "default" | "sm";
  children?: React.ReactNode;
}

export function SeverityBadge({ severity, size, children }: SeverityBadgeProps) {
  return (
    <Badge variant="outline" className={cn("font-medium capitalize", severities[severity?.toLowerCase() ?? ""] ?? neutral, size === "sm" && "px-2")}>
      {children ?? severity}
    </Badge>
  );
}

const statuses: Record<string, string> = {
  active: positive,
  completed: positive,
  ready: positive,
  error: critical,
  failed: critical,
  queued: pending,
  running: pending,
  generating: pending,
};

export function StatusBadge({ status }: { status: string | undefined | null }) {
  if (!status) return null;

  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium capitalize", statuses[status.toLowerCase()] ?? neutral)}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {status}
    </Badge>
  );
}
