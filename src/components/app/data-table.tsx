import {
  type ColumnDef,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown, Inbox, type LucideIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { EmptyState } from "@/components/app/empty-state";
import { TablePagination } from "@/components/app/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

interface DataTableProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  loading?: boolean | undefined;
  pageSize?: number | undefined;
  empty?: { icon?: LucideIcon; title: string; description?: string; action?: ReactNode };
  /** Render each row as a card below md instead of a wide table */
  renderMobileRow?: ((row: TData) => ReactNode) | undefined;
  onRowClick?: ((row: TData) => void) | undefined;
  toolbar?: ReactNode | undefined;
}

export function DataTable<TData>({
  columns,
  data,
  loading,
  pageSize = 10,
  empty,
  renderMobileRow,
  onRowClick,
  toolbar,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
  });

  const rows = table.getRowModel().rows;
  const isEmpty = !loading && data.length === 0;

  return (
    <div className="surface-card overflow-hidden">
      {toolbar && <div className="border-b border-border p-3 md:p-4">{toolbar}</div>}

      {isEmpty ? (
        <EmptyState
          icon={empty?.icon ?? Inbox}
          title={empty?.title ?? "لا توجد بيانات"}
          description={empty?.description}
          action={empty?.action}
        />
      ) : (
        <>
          {renderMobileRow && (
            <ul className="divide-y divide-border md:hidden">
              {loading
                ? Array.from({ length: 4 }).map((_, i) => (
                    <li key={i} className="space-y-2 p-4">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-4 w-1/3" />
                    </li>
                  ))
                : rows.map((row) => (
                    <li
                      key={row.id}
                      className={cn("p-4", onRowClick && "cursor-pointer active:bg-surface-subtle")}
                      onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    >
                      {renderMobileRow(row.original)}
                    </li>
                  ))}
            </ul>
          )}

          <div className={cn(renderMobileRow && "hidden md:block")}>
            <Table className="scrollbar-thin">
              <TableHeader>
                {table.getHeaderGroups().map((hg) => (
                  <TableRow key={hg.id} className="hover:bg-transparent">
                    {hg.headers.map((header) => {
                      const canSort = header.column.getCanSort();
                      const sorted = header.column.getIsSorted();
                      return (
                        <TableHead
                          key={header.id}
                          style={{ width: header.getSize() !== 150 ? header.getSize() : undefined }}
                        >
                          {header.isPlaceholder ? null : canSort ? (
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className="inline-flex items-center gap-1 rounded hover:text-foreground"
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              {sorted === "asc" ? (
                                <ArrowUp className="size-3.5" />
                              ) : sorted === "desc" ? (
                                <ArrowDown className="size-3.5" />
                              ) : (
                                <ChevronsUpDown className="size-3.5 opacity-50" />
                              )}
                            </button>
                          ) : (
                            flexRender(header.column.columnDef.header, header.getContext())
                          )}
                        </TableHead>
                      );
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {loading
                  ? Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i} className="hover:bg-transparent">
                        {columns.map((_c, j) => (
                          <TableCell key={j}>
                            <Skeleton className="h-4 w-full max-w-32" />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  : rows.map((row) => (
                      <TableRow
                        key={row.id}
                        className={cn(onRowClick && "cursor-pointer")}
                        onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
          </div>

          {!loading && data.length > table.getState().pagination.pageSize && (
            <TablePagination
              page={table.getState().pagination.pageIndex}
              pageSize={table.getState().pagination.pageSize}
              total={data.length}
              onPageChange={(p) => table.setPageIndex(p)}
              onPageSizeChange={(s) => table.setPageSize(s)}
            />
          )}
        </>
      )}
    </div>
  );
}
