"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { EmptyState } from "./empty-state"
import { cn } from "@/lib/utils"

export interface Column<T> {
  id: string
  header: React.ReactNode
  cell: (row: T) => React.ReactNode
  /** Enables sorting when provided */
  sortValue?: (row: T) => string | number
  align?: "left" | "right" | "center"
  className?: string
  /** Hide below the md breakpoint to keep tables readable on phones */
  hideOnMobile?: boolean
}

interface DataTableProps<T> {
  rows: T[]
  columns: Column<T>[]
  getRowId: (row: T) => string
  rowHref?: (row: T) => string
  pageSize?: number
  initialSort?: { id: string; desc: boolean }
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: React.ReactNode
  className?: string
  /** Shown at the right of the pagination bar (e.g. totals) */
  footer?: React.ReactNode
}

/**
 * Lightweight sortable + paginated table. Filtering is done by the caller so
 * each screen can compose its own toolbar. TanStack Table was not needed for
 * the prototype's data sizes (see docs/decisions/0001-prototype-stack.md).
 */
export function DataTable<T>({
  rows,
  columns,
  getRowId,
  rowHref,
  pageSize = 10,
  initialSort,
  emptyTitle = "Sin resultados",
  emptyDescription = "Prueba con otros filtros o términos de búsqueda.",
  emptyAction,
  className,
  footer,
}: DataTableProps<T>) {
  const router = useRouter()
  const [sort, setSort] = useState(initialSort ?? null)
  const [page, setPage] = useState(0)

  const sorted = useMemo(() => {
    if (!sort) return rows
    const column = columns.find((c) => c.id === sort.id)
    if (!column?.sortValue) return rows
    const get = column.sortValue
    return [...rows].sort((a, b) => {
      const va = get(a)
      const vb = get(b)
      const result = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "es")
      return sort.desc ? -result : result
    })
  }, [rows, columns, sort])

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize))
  const currentPage = Math.min(page, pageCount - 1)
  const visible = sorted.slice(currentPage * pageSize, currentPage * pageSize + pageSize)

  function toggleSort(id: string) {
    setSort((prev) => (prev?.id === id ? (prev.desc ? null : { id, desc: true }) : { id, desc: false }))
  }

  return (
    <div className={cn("overflow-hidden rounded-lg border bg-card shadow-xs", className)}>
      <Table>
        <TableHeader className="bg-muted/40">
          <TableRow className="hover:bg-transparent">
            {columns.map((column) => {
              const active = sort?.id === column.id
              const Icon = !active ? ArrowUpDown : sort?.desc ? ArrowDown : ArrowUp
              return (
                <TableHead
                  key={column.id}
                  aria-sort={active ? (sort?.desc ? "descending" : "ascending") : undefined}
                  className={cn(column.align === "right" && "text-right", column.align === "center" && "text-center", column.hideOnMobile && "hidden md:table-cell", column.className)}
                >
                  {column.sortValue ? (
                    <button type="button" onClick={() => toggleSort(column.id)} className={cn("inline-flex items-center gap-1 uppercase hover:text-foreground", active && "text-foreground")}>
                      {column.header}
                      <Icon className="size-3" aria-hidden />
                    </button>
                  ) : (
                    column.header
                  )}
                </TableHead>
              )
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="p-0">
                <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
              </TableCell>
            </TableRow>
          ) : (
            visible.map((row) => {
              const href = rowHref?.(row)
              return (
                <TableRow
                  key={getRowId(row)}
                  className={cn(href && "cursor-pointer")}
                  onClick={href ? (event) => {
                    if ((event.target as HTMLElement).closest("a,button,input,[role=menuitem],[role=checkbox]")) return
                    router.push(href)
                  } : undefined}
                >
                  {columns.map((column) => (
                    <TableCell key={column.id} className={cn(column.align === "right" && "text-right tabular", column.align === "center" && "text-center", column.hideOnMobile && "hidden md:table-cell", column.className)}>
                      {column.cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              )
            })
          )}
        </TableBody>
      </Table>
      {sorted.length > 0 ? (
        <div className="flex flex-col gap-2 border-t px-3 py-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span className="tabular">
            {currentPage * pageSize + 1}–{Math.min((currentPage + 1) * pageSize, sorted.length)} de {sorted.length}
          </span>
          <div className="flex items-center gap-3">
            {footer}
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon-sm" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 0} aria-label="Página anterior">
                <ChevronLeft />
              </Button>
              <span className="tabular min-w-14 text-center text-xs">
                {currentPage + 1} / {pageCount}
              </span>
              <Button variant="ghost" size="icon-sm" onClick={() => setPage(currentPage + 1)} disabled={currentPage >= pageCount - 1} aria-label="Página siguiente">
                <ChevronRight />
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
