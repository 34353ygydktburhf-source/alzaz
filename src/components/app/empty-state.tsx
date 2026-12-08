import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string | undefined;
  action?: ReactNode | undefined;
  className?: string | undefined;
  tone?: "default" | "danger" | undefined;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  tone = "default",
}: EmptyStateProps) {
  return (
    <div
      className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}
    >
      <div
        className={cn(
          "mb-4 flex size-14 items-center justify-center rounded-2xl",
          tone === "danger"
            ? "bg-destructive-soft text-destructive"
            : "bg-primary-soft text-primary",
        )}
      >
        <Icon className="size-7" aria-hidden />
      </div>
      <h3 className="text-heading">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-caption text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
