"use client";

import { useT } from "@/components/i18n-provider";
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupText,
} from "@/components/liquid-glass/glass-button-group";
import { Select } from "@/components/ui/select";
import { ChevronLeft, ChevronRight } from "lucide-react";

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export function DataTablePagination({
  totalItems,
  pageSize,
  onPageSizeChange,
  currentPage,
  totalPages,
  onPageChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
}: {
  totalItems: number;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  pageSizeOptions?: number[];
}) {
  const t = useT();
  if (totalItems === 0) return null;

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
        <span className="font-medium">{t("common.show")}</span>
        <Select
          aria-label={t("common.rowsPerPage")}
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="w-24"
        >
          {pageSizeOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </Select>
        <span className="tabular-nums">
          {t("common.showingRange", {
            start: startItem,
            end: endItem,
            total: totalItems,
          })}
        </span>
      </div>

      <GlassButtonGroup
        size="lg"
        aria-label={t("common.pagination")}
        className="self-center sm:self-auto"
      >
        <GlassButtonGroupItem
          aria-label={t("common.prev")}
          disabled={currentPage <= 1}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        >
          <ChevronLeft aria-hidden="true" />
        </GlassButtonGroupItem>
        <GlassButtonGroupText className="tabular-nums">
          {currentPage} / {totalPages}
        </GlassButtonGroupText>
        <GlassButtonGroupItem
          aria-label={t("common.next")}
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        >
          <ChevronRight aria-hidden="true" />
        </GlassButtonGroupItem>
      </GlassButtonGroup>
    </div>
  );
}
