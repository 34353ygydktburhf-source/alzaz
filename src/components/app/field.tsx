import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Wraps a control in a label so the text names the control. */
export function Field({
  label,
  required,
  className,
  children,
}: {
  label: string;
  required?: boolean | undefined;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <label className={cn("grid gap-1.5 text-sm font-medium", className)}>
      <span>
        {label}
        {required && <span className="ms-0.5 text-destructive">*</span>}
      </span>
      {children}
    </label>
  );
}
