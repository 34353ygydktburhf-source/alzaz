import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatNumber } from "@/lib/format";

interface TablePaginationProps {
  page: number; // zero-based
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: ((size: number) => void) | undefined;
}

export function TablePagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: TablePaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-3 sm:flex-row">
      <p className="text-caption text-muted-foreground">
        عرض <span className="num font-semibold text-foreground">{formatNumber(from)}</span>–
        <span className="num font-semibold text-foreground">{formatNumber(to)}</span> من{" "}
        <span className="num font-semibold text-foreground">{formatNumber(total)}</span>
      </p>
      <div className="flex items-center gap-2">
        {onPageSizeChange && (
          <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
            <SelectTrigger className="h-8 w-[4.5rem] text-xs" aria-label="عدد الصفوف">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from(new Set([pageSize, 10, 25, 50]))
                .sort((a, b) => a - b)
                .map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        )}
        <Button
          variant="secondary"
          size="icon-sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page === 0}
          aria-label="الصفحة السابقة"
        >
          <ChevronRight />
        </Button>
        <span className="min-w-20 text-center text-caption font-semibold">
          صفحة <span className="num">{page + 1}</span> من <span className="num">{pageCount}</span>
        </span>
        <Button
          variant="secondary"
          size="icon-sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pageCount - 1}
          aria-label="الصفحة التالية"
        >
          <ChevronLeft />
        </Button>
      </div>
    </div>
  );
}
