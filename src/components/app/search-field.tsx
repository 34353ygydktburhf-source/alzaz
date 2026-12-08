import { ScanBarcode, Search, X } from "lucide-react";
import * as React from "react";

import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SearchFieldProps extends Omit<InputProps, "onChange" | "value"> {
  value: string;
  onValueChange: (value: string) => void;
  /** Show the barcode hint icon (scanner input works as normal typing + Enter) */
  barcode?: boolean | undefined;
  shortcutHint?: string | undefined;
}

export const SearchField = React.forwardRef<HTMLInputElement, SearchFieldProps>(
  (
    {
      value,
      onValueChange,
      barcode,
      shortcutHint,
      className,
      inputSize,
      placeholder = "بحث…",
      ...props
    },
    ref,
  ) => {
    return (
      <div className={cn("relative w-full", className)}>
        <Search
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          ref={ref}
          type="search"
          inputSize={inputSize}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          placeholder={placeholder}
          className={cn(
            "ps-9 [&::-webkit-search-cancel-button]:hidden",
            (value || barcode || shortcutHint) && "pe-20",
          )}
          {...props}
        />
        <div className="absolute end-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {value ? (
            <button
              type="button"
              onClick={() => onValueChange("")}
              className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
              aria-label="مسح البحث"
            >
              <X className="size-4" />
            </button>
          ) : (
            <>
              {shortcutHint && (
                <kbd className="hidden rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 font-sans text-[0.6875rem] font-semibold text-muted-foreground sm:inline">
                  {shortcutHint}
                </kbd>
              )}
              {barcode && (
                <ScanBarcode
                  className="size-4 text-muted-foreground"
                  aria-label="يدعم قارئ الباركود"
                />
              )}
            </>
          )}
        </div>
      </div>
    );
  },
);
SearchField.displayName = "SearchField";
