import { useState } from "react";

import { CURRENCY_SYMBOL, formatCompactNumber, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

interface MoneyProps {
  value: number;
  className?: string | undefined;
  /** Show the currency symbol in a lighter, smaller style */
  symbolClassName?: string | undefined;
  tone?: "default" | "positive" | "negative" | "auto" | undefined;
  /** Compact >= 1,000 numbers as K / M with full amount on hover or click (default true). */
  compact?: boolean | undefined;
}

/** Financial value: tabular digits; compacts >= 1,000 as K / M and reveals full value on hover/click. */
export function Money({
  value,
  className,
  symbolClassName,
  tone = "default",
  compact = true,
}: MoneyProps) {
  const [hovered, setHovered] = useState(false);
  const [clicked, setClicked] = useState(false);

  const resolved = tone === "auto" ? (value < 0 ? "negative" : "default") : tone;
  const fullNumber = formatMoney(value, { symbol: false });
  const compacted = compact ? formatCompactNumber(value) : { text: fullNumber, isCompacted: false };

  const showInlineFull = !compacted.isCompacted || clicked;
  const displayValue = showInlineFull ? fullNumber : compacted.text;

  return (
    <span
      onMouseEnter={() => compacted.isCompacted && setHovered(true)}
      onMouseLeave={() => {
        if (compacted.isCompacted) {
          setHovered(false);
          setClicked(false);
        }
      }}
      onClick={(e) => {
        if (compacted.isCompacted) {
          e.stopPropagation();
          setClicked((prev) => !prev);
        }
      }}
      title={compacted.isCompacted ? `${fullNumber} ${CURRENCY_SYMBOL}` : undefined}
      className={cn(
        "num relative inline-flex items-baseline gap-1 whitespace-nowrap font-bold",
        compacted.isCompacted && "cursor-pointer",
        resolved === "positive" && "text-success",
        resolved === "negative" && "text-destructive",
        className,
      )}
    >
      <span dir="ltr">{displayValue}</span>
      <span className={cn("text-[0.75em] font-semibold text-muted-foreground", symbolClassName)}>
        {CURRENCY_SYMBOL}
      </span>

      {compacted.isCompacted && hovered && !clicked && (
        <span
          role="tooltip"
          dir="ltr"
          className="pointer-events-none absolute bottom-full start-1/2 z-50 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-popover px-2.5 py-1 text-xs font-extrabold text-popover-foreground shadow-lg animate-in fade-in duration-100"
        >
          {fullNumber} {CURRENCY_SYMBOL}
        </span>
      )}
    </span>
  );
}
