"use client";

import { ControlRow } from "@/components/ui/glass-context";
import { Select } from "@/components/ui/select";
import { useEffect, useMemo, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { formatIdr } from "@/lib/utils";
import { localeToBcp47, type Locale } from "@/lib/i18n/config";
import type {
  Transaction,
  TransactionStatus,
  TransactionType,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTablePagination } from "@/components/ui/data-table-pagination";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { HigSegmented } from "@/components/ui/hig-settings";
import { Input } from "@/components/ui/input";
import { showToast } from "@/components/ui/toast";
import { useI18n } from "@/components/i18n-provider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChevronDown,
  Download,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from "lucide-react";

type DatePreset = "all" | "today" | "7d" | "30d" | "custom";

const STATUS_FILTERS: Array<"all" | TransactionStatus> = [
  "all",
  "paid",
  "pending",
  "expired",
  "failed",
  "cancelled",
];

const DATE_PRESETS: DatePreset[] = ["all", "today", "7d", "30d", "custom"];

function statusTextClass(status: TransactionStatus): string {
  switch (status) {
    case "paid":
      return "text-[hsl(var(--ok-fg))]";
    case "pending":
      return "text-[hsl(var(--warn-fg))]";
    case "failed":
    case "cancelled":
      return "text-destructive";
    default:
      return "text-muted-foreground";
  }
}

function formatWib(iso: string | null, locale: Locale): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString(localeToBcp47(locale), {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatWibFull(iso: string | null, locale: Locale): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString(localeToBcp47(locale), {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getWibTodayDateStr(): string {
  const wibNow = new Date(Date.now() + 7 * 3600 * 1000);
  return wibNow.toISOString().slice(0, 10);
}

function csvEscape(value: string | number | null | undefined): string {
  const str = value == null ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function TransactionList({
  tenantId,
  initialTransactions,
  deviceNameById,
  devices = [],
}: {
  tenantId: string;
  initialTransactions: Transaction[];
  deviceNameById: Record<string, string>;
  devices?: Array<{ id: string; device_name: string }>;
}) {
  const { t, locale } = useI18n();
  const [transactions, setTransactions] =
    useState<Transaction[]>(initialTransactions);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | TransactionStatus>(
    "all"
  );
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [deviceFilter, setDeviceFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilterCount =
    (deviceFilter !== "all" ? 1 : 0) +
    (typeFilter !== "all" ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0) +
    (datePreset !== "all" ? 1 : 0);

  const statusFilterLabels: Record<"all" | TransactionStatus, string> = {
    all: t("transactions.statusAll"),
    paid: t("transactions.statusPaid"),
    pending: t("transactions.statusPending"),
    expired: t("transactions.statusExpired"),
    failed: t("transactions.statusFailed"),
    cancelled: t("transactions.statusCancelled"),
  };

  const datePresetOptions = DATE_PRESETS.map((value) => ({
    value,
    label:
      value === "all"
        ? t("transactions.dateAll")
        : value === "today"
          ? t("transactions.dateToday")
          : value === "7d"
            ? t("transactions.date7d")
            : value === "30d"
              ? t("transactions.date30d")
              : t("transactions.dateCustom"),
  }));

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, datePreset, customFrom, customTo, deviceFilter, typeFilter, pageSize]);

  async function syncTransactionStatus(tx: Transaction) {
    setSyncingId(tx.id);
    try {
      const res = await fetch(`/api/transactions/${tx.id}/sync`, {
        method: "POST",
      });
      const json = (await res.json().catch(() => ({}))) as {
        transaction?: Transaction;
        synced?: boolean;
        error?: string;
      };
      if (!res.ok || !json.transaction) {
        throw new Error(json.error || t("transactions.syncFailed"));
      }
      const updated = json.transaction;
      setTransactions((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSelectedTx((prev) => (prev?.id === updated.id ? updated : prev));
      const okMsg =
        updated.status !== tx.status
          ? t("transactions.statusUpdated", {
              orderId: updated.order_id,
              status: updated.status,
            })
          : t("transactions.statusUnchanged", {
              orderId: updated.order_id,
              status: updated.status,
            });
      showToast(okMsg, "success");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t("transactions.syncFailed");
      showToast(msg, "error");
    } finally {
      setSyncingId(null);
    }
  }

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel(`transactions:${tenantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "transactions",
          filter: `tenant_id=eq.${tenantId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const added = payload.new as Transaction;
            setTransactions((prev) =>
              prev.some((item) => item.id === added.id)
                ? prev
                : [added, ...prev].slice(0, 1000)
            );
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as Transaction;
            setTransactions((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
            setSelectedTx((prev) => (prev?.id === updated.id ? updated : prev));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tenantId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let minMs: number | null = null;
    let maxMs: number | null = null;

    if (datePreset !== "all") {
      const todayWib = getWibTodayDateStr();
      const todayStartMs = new Date(`${todayWib}T00:00:00+07:00`).getTime();
      if (datePreset === "today") {
        minMs = todayStartMs;
      } else if (datePreset === "7d") {
        minMs = todayStartMs - 6 * 86_400_000;
      } else if (datePreset === "30d") {
        minMs = todayStartMs - 29 * 86_400_000;
      } else if (datePreset === "custom") {
        if (customFrom) {
          minMs = new Date(`${customFrom}T00:00:00+07:00`).getTime();
        }
        if (customTo) {
          maxMs = new Date(`${customTo}T23:59:59.999+07:00`).getTime();
        }
      }
    }

    return transactions.filter((tx) => {
      if (statusFilter !== "all" && tx.status !== statusFilter) return false;
      if (typeFilter !== "all" && tx.transaction_type !== typeFilter) {
        return false;
      }
      if (deviceFilter === "unbound" && tx.device_id !== null) return false;
      if (
        deviceFilter !== "all" &&
        deviceFilter !== "unbound" &&
        tx.device_id !== deviceFilter
      ) {
        return false;
      }
      if (minMs !== null || maxMs !== null) {
        const createdMs = new Date(tx.created_at).getTime();
        if (minMs !== null && createdMs < minMs) return false;
        if (maxMs !== null && createdMs > maxMs) return false;
      }
      if (q) {
        const matchOrder = tx.order_id.toLowerCase().includes(q);
        const matchProvider = (tx.provider_tx_id ?? "")
          .toLowerCase()
          .includes(q);
        if (!matchOrder && !matchProvider) return false;
      }
      return true;
    });
  }, [
    transactions,
    query,
    statusFilter,
    datePreset,
    customFrom,
    customTo,
    deviceFilter,
    typeFilter,
  ]);

  const statusCounts = useMemo(() => {
    const counts: Record<"all" | TransactionStatus, number> = {
      all: transactions.length,
      paid: 0,
      pending: 0,
      expired: 0,
      failed: 0,
      cancelled: 0,
    };
    for (const tx of transactions) {
      counts[tx.status] += 1;
    }
    return counts;
  }, [transactions]);

  const paidSummary = useMemo(() => {
    let paidCount = 0;
    let paidTotal = 0;
    for (const tx of filtered) {
      if (tx.status === "paid") {
        paidCount += 1;
        paidTotal += tx.amount_idr;
      }
    }
    return { paidCount, paidTotal };
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  function handleExportCsv() {
    const headers = [
      "Order ID",
      t("transactions.csvType"),
      t("transactions.csvDevice"),
      t("transactions.csvAmount"),
      t("transactions.csvStatus"),
      "Provider TX ID",
      t("transactions.csvCreated"),
      t("transactions.csvPaid"),
      t("transactions.csvExpires"),
    ];
    const rows = filtered.map((tx) => [
      tx.order_id,
      tx.transaction_type === "reprint"
        ? t("transactions.reprint")
        : t("transactions.session"),
      tx.device_id
        ? deviceNameById[tx.device_id] ?? t("transactions.kioskFallback")
        : t("transactions.unboundDevice"),
      tx.amount_idr,
      tx.status,
      tx.provider_tx_id ?? "",
      formatWibFull(tx.created_at, locale),
      formatWibFull(tx.paid_at, locale),
      formatWibFull(tx.expires_at, locale),
    ]);

    const csv =
      "\uFEFF" +
      [headers, ...rows]
        .map((row) => row.map((cell) => csvEscape(cell)).join(","))
        .join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ibooth-transactions-${getWibTodayDateStr()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-4">
        <ControlRow size="lg">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-xs">
            <Input
              placeholder={t("transactions.searchPlaceholder")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              start={<Search aria-hidden="true" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!filtersOpen && (
              <p className="mr-1 text-xs font-medium text-muted-foreground tabular-nums">
                {t("transactions.summary", {
                  count: filtered.length,
                  paidCount: paidSummary.paidCount,
                  amount: formatIdr(paidSummary.paidTotal),
                })}
              </p>
            )}

            <Button
              type="button"
              variant="outline"
              aria-expanded={filtersOpen}
              aria-controls="transactions-filters-panel"
              onClick={() => setFiltersOpen((prev) => !prev)}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              {activeFilterCount > 0
                ? `${t("common.filters")} (${activeFilterCount})`
                : t("common.filters")}
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  filtersOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
            >
              <Download className="h-4 w-4" />
              {t("transactions.exportCsv")}
            </Button>
          </div>
        </div>
        </ControlRow>

        {filtersOpen && (
          <div
            id="transactions-filters-panel"
            className="flex flex-col gap-3 border-t border-border pt-3"
          >
            <ControlRow size="lg">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative w-full sm:w-48">
                  <Select
                    aria-label={t("transactions.filterDeviceAria")}
                    value={deviceFilter}
                    onChange={(e) => setDeviceFilter(e.target.value)}
                  >
                    <option value="all">{t("transactions.allDevices")}</option>
                    {devices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.device_name}
                      </option>
                    ))}
                    <option value="unbound">{t("transactions.unboundDevice")}</option>
                  </Select>
                </div>

                <div className="relative w-full sm:w-48">
                  <Select
                    aria-label={t("transactions.filterTypeAria")}
                    value={typeFilter}
                    onChange={(e) =>
                      setTypeFilter(e.target.value as "all" | TransactionType)
                    }
                  >
                    <option value="all">{t("transactions.allTypes")}</option>
                    <option value="session">{t("transactions.sessionPhoto")}</option>
                    <option value="reprint">{t("transactions.reprint")}</option>
                  </Select>
                </div>
              </div>
            </ControlRow>

            <HigSegmented
              ariaLabel={t("common.filters")}
              size="md"
              value={statusFilter}
              onChange={setStatusFilter}
              options={STATUS_FILTERS.map((value) => ({
                value,
                label: `${statusFilterLabels[value]} (${statusCounts[value]})`,
              }))}
            />

            <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
              <HigSegmented
                ariaLabel={t("transactions.dateRangeAria")}
                size="md"
                value={datePreset}
                onChange={setDatePreset}
                options={datePresetOptions}
              />

              <p className="text-xs font-medium text-muted-foreground tabular-nums">
                {t("transactions.summary", {
                  count: filtered.length,
                  paidCount: paidSummary.paidCount,
                  amount: formatIdr(paidSummary.paidTotal),
                })}
              </p>
            </div>

            {datePreset === "custom" && (
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <span className="text-xs font-semibold text-muted-foreground">
                  {t("transactions.wibRange")}
                </span>
                <Input
                  type="date"
                  aria-label={t("transactions.fromDateAria")}
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="w-44"
                />
                <span className="text-xs text-muted-foreground">
                  {t("transactions.dateTo")}
                </span>
                <Input
                  type="date"
                  aria-label={t("transactions.toDateAria")}
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="w-44"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t("transactions.empty")}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-2.5 md:hidden">
            {paginated.map((tx) => (
              <Card
                key={tx.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedTx(tx)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedTx(tx);
                  }
                }}
                className="cursor-pointer transition-colors hover:bg-secondary/40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <CardContent className="space-y-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-xs font-semibold">
                      {tx.order_id}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      {tx.transaction_type === "reprint" && (
                        <span className="text-xs font-semibold text-[hsl(var(--warn-fg))]">
                          {t("transactions.reprint")}
                        </span>
                      )}
                      <span
                        className={`text-xs font-semibold capitalize ${statusTextClass(tx.status)}`}
                      >
                        {tx.status}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold tabular-nums">
                      {formatIdr(tx.amount_idr)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {tx.device_id
                        ? deviceNameById[tx.device_id] ??
                          t("transactions.kioskFallback")
                        : t("transactions.unboundDevice")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                    <span>
                      {t("transactions.created", {
                        time: formatWib(tx.created_at, locale),
                      })}
                    </span>
                    <span>
                      {t("transactions.paidAt", {
                        time: formatWib(tx.paid_at, locale),
                      })}
                    </span>
                  </div>
                  {tx.status === "pending" && (
                    <div className="flex justify-end pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={syncingId === tx.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          syncTransactionStatus(tx);
                        }}
                      >
                        <RefreshCw
                          className={`h-4 w-4 ${syncingId === tx.id ? "animate-spin" : ""}`}
                        />
                        {t("transactions.checkStatus")}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-[12px] border border-border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("transactions.colOrderId")}</TableHead>
                  <TableHead>{t("transactions.colType")}</TableHead>
                  <TableHead>{t("transactions.colDevice")}</TableHead>
                  <TableHead className="text-right">
                    {t("transactions.colAmount")}
                  </TableHead>
                  <TableHead>{t("transactions.colStatus")}</TableHead>
                  <TableHead>{t("transactions.colCreated")}</TableHead>
                  <TableHead>{t("transactions.colPaid")}</TableHead>
                  <TableHead className="text-right">
                    {t("transactions.colAction")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map((tx) => (
                  <TableRow
                    key={tx.id}
                    tabIndex={0}
                    onClick={() => setSelectedTx(tx)}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedTx(tx);
                      }
                    }}
                    className="cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <TableCell className="font-mono text-xs font-medium">
                      {tx.order_id}
                    </TableCell>
                    <TableCell>
                      {tx.transaction_type === "reprint" ? (
                        <span className="text-xs font-semibold text-[hsl(var(--warn-fg))]">
                          {t("transactions.reprint")}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {t("transactions.session")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {tx.device_id
                        ? deviceNameById[tx.device_id] ??
                          t("transactions.kioskFallback")
                        : t("transactions.unboundDevice")}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatIdr(tx.amount_idr)}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`text-xs font-semibold capitalize ${statusTextClass(tx.status)}`}
                      >
                        {tx.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {formatWib(tx.created_at, locale)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {formatWib(tx.paid_at, locale)}
                    </TableCell>
                    <TableCell className="text-right">
                      {tx.status === "pending" ? (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={syncingId === tx.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            syncTransactionStatus(tx);
                          }}
                        >
                          <RefreshCw
                            className={`h-4 w-4 ${syncingId === tx.id ? "animate-spin" : ""}`}
                          />
                          {t("transactions.checkStatus")}
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {t("transactions.detail")}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <DataTablePagination
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageSizeChange={setPageSize}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </>
      )}

      <Dialog
        open={Boolean(selectedTx)}
        onOpenChange={(open) => {
          if (!open) setSelectedTx(null);
        }}
      >
        <DialogContent width="lg">
          <DialogHeader>
            <DialogTitle>{t("transactions.detailTitle")}</DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {selectedTx?.order_id}
            </DialogDescription>
          </DialogHeader>

          {selectedTx && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-y-2 rounded-[10px] border border-border bg-background/60 p-3.5">
                <span className="text-muted-foreground">
                  {t("transactions.colStatus")}
                </span>
                <span
                  className={`font-semibold capitalize ${statusTextClass(selectedTx.status)}`}
                >
                  {selectedTx.status}
                </span>

                <span className="text-muted-foreground">
                  {t("transactions.colType")}
                </span>
                <span className="font-medium">
                  {selectedTx.transaction_type === "reprint"
                    ? t("transactions.reprint")
                    : t("transactions.sessionBooth")}
                </span>

                <span className="text-muted-foreground">
                  {t("transactions.colAmount")}
                </span>
                <span className="font-bold tabular-nums">
                  {formatIdr(selectedTx.amount_idr)}
                </span>

                <span className="text-muted-foreground">
                  {t("transactions.colDevice")}
                </span>
                <span className="font-medium">
                  {selectedTx.device_id
                    ? deviceNameById[selectedTx.device_id] ??
                      t("transactions.kioskFallback")
                    : t("transactions.unboundDevice")}
                </span>

                <span className="text-muted-foreground">
                  {t("transactions.providerTxId")}
                </span>
                <span className="break-all font-mono">
                  {selectedTx.provider_tx_id ?? "-"}
                </span>

                <span className="text-muted-foreground">
                  {t("transactions.colCreated")}
                </span>
                <span className="tabular-nums">
                  {formatWibFull(selectedTx.created_at, locale)}
                </span>

                <span className="text-muted-foreground">
                  {t("transactions.colPaid")}
                </span>
                <span className="tabular-nums">
                  {formatWibFull(selectedTx.paid_at, locale)}
                </span>

                <span className="text-muted-foreground">
                  {t("transactions.colExpires")}
                </span>
                <span className="tabular-nums">
                  {formatWibFull(selectedTx.expires_at, locale)}
                </span>
              </div>

              {selectedTx.raw_webhook && (
                <details className="rounded-[10px] border border-border bg-background/40 p-3">
                  <summary className="cursor-pointer font-semibold text-muted-foreground">
                    {t("transactions.webhookPayload")}
                  </summary>
                  <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] text-foreground">
                    {JSON.stringify(selectedTx.raw_webhook, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          )}

          <DialogFooter>
            {selectedTx?.status === "pending" && (
              <Button
                type="button"
                variant="outline"
                disabled={syncingId === selectedTx.id}
                onClick={() => syncTransactionStatus(selectedTx)}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncingId === selectedTx.id ? "animate-spin" : ""}`}
                />
                {t("transactions.checkStatusMidtrans")}
              </Button>
            )}
            <Button type="button" onClick={() => setSelectedTx(null)}>
              {t("common.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
