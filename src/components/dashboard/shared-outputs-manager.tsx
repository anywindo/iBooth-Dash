"use client";

import { useEffect, useMemo, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { localeToBcp47, type Locale } from "@/lib/i18n/config";
import type { KioskDevice, SharedOutput } from "@/types/database";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { showToast } from "@/components/ui/toast";
import { useI18n } from "@/components/i18n-provider";
import {
  AlertCircle,
  ChevronDown,
  Clapperboard,
  CloudDownload,
  Copy,
  ExternalLink,
  Eye,
  Film,
  Image as ImageIcon,
  Images,
  LayoutGrid,
  List,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";

type StatusFilter = "all" | "active" | "expired";
type ViewMode = "gallery" | "list";
type Translate = (
  key: string,
  vars?: Record<string, string | number>
) => string;

function formatWibDateTime(iso: string | null, locale: Locale): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString(localeToBcp47(locale), {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value >= 10 || unitIndex === 0 ? Math.round(value) : value.toFixed(1)} ${units[unitIndex]}`;
}

function isOutputActive(expiresAt: string, nowMs: number): boolean {
  const ms = Date.parse(expiresAt);
  return Number.isFinite(ms) && ms > nowMs;
}

function formatRemaining(
  expiresAt: string,
  nowMs: number,
  t: Translate
): string {
  const diffMs = Date.parse(expiresAt) - nowMs;
  if (!Number.isFinite(diffMs) || diffMs <= 0) return t("outputs.expired");
  const hours = Math.floor(diffMs / 3_600_000);
  const mins = Math.floor((diffMs % 3_600_000) / 60_000);
  if (hours > 0) return t("outputs.remainingHours", { hours, mins });
  return t("outputs.remainingMins", { mins: Math.max(1, mins) });
}

function formatMediaSummary(item: SharedOutput, t: Translate): string {
  const parts: string[] = [];
  if (item.live_video_url) parts.push("Live");
  if (item.live_reel_url) parts.push("Reel");
  if (item.loop_gif_url) parts.push("GIF");
  const photoCount = Array.isArray(item.photo_urls)
    ? item.photo_urls.length
    : 0;
  if (photoCount > 0) parts.push(t("outputs.photosCount", { count: photoCount }));
  return parts.length > 0 ? parts.join(" · ") : t("outputs.strip");
}

function OutputThumbnail({
  url,
  alt,
  expired,
  className,
}: {
  url: string | null;
  alt: string;
  expired: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);

  if (!url || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 bg-muted/50 text-muted-foreground ${className ?? ""}`}
      >
        <ImageIcon className="h-7 w-7 opacity-50" />
        <span className="text-[11px] font-medium">
          {expired ? t("outputs.mediaExpired") : t("outputs.noPreview")}
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-contain bg-muted/30 ${className ?? ""}`}
    />
  );
}

export function SharedOutputsManager({
  tenantId,
  initialOutputs,
  devices,
  initialError = null,
}: {
  tenantId: string;
  initialOutputs: SharedOutput[];
  devices: Pick<KioskDevice, "id" | "device_name">[];
  initialError?: string | null;
}) {
  const { t, locale } = useI18n();
  const [outputs, setOutputs] = useState<SharedOutput[]>(initialOutputs);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [searchQuery, setSearchQuery] = useState("");
  const [deviceFilter, setDeviceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("gallery");
  const [pageSize, setPageSize] = useState(12);
  const [currentPage, setCurrentPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [syncingR2, setSyncingR2] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [previewTarget, setPreviewTarget] = useState<SharedOutput | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SharedOutput | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setOutputs(initialOutputs);
    setLoadError(initialError);
  }, [initialOutputs, initialError]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel(`shared-outputs-${tenantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "shared_outputs",
          filter: `tenant_id=eq.${tenantId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as SharedOutput;
            setOutputs((prev) => {
              const filtered = prev.filter((item) => item.id !== row.id);
              return [row, ...filtered];
            });
          } else if (payload.eventType === "UPDATE") {
            const row = payload.new as SharedOutput;
            setOutputs((prev) =>
              prev.map((item) => (item.id === row.id ? row : item))
            );
          } else if (payload.eventType === "DELETE") {
            const oldRow = payload.old as { id?: string };
            if (oldRow?.id) {
              setOutputs((prev) =>
                prev.filter((item) => item.id !== oldRow.id)
              );
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tenantId]);

  const deviceNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const d of devices) {
      map[d.id] = d.device_name;
    }
    return map;
  }, [devices]);

  const summary = useMemo(() => {
    let activeCount = 0;
    let expiredCount = 0;
    let totalBytes = 0;
    for (const item of outputs) {
      if (isOutputActive(item.expires_at, nowMs)) {
        activeCount += 1;
      } else {
        expiredCount += 1;
      }
      totalBytes += Number(item.total_size_bytes) || 0;
    }
    return {
      total: outputs.length,
      activeCount,
      expiredCount,
      totalBytes,
    };
  }, [outputs, nowMs]);

  const filteredOutputs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return outputs.filter((item) => {
      if (deviceFilter !== "all" && item.device_id !== deviceFilter) {
        return false;
      }
      const active = isOutputActive(item.expires_at, nowMs);
      if (statusFilter === "active" && !active) return false;
      if (statusFilter === "expired" && active) return false;
      if (q) {
        const matchTemplate = item.template_name.toLowerCase().includes(q);
        const matchSession = item.session_id.toLowerCase().includes(q);
        const devName = item.device_id
          ? (deviceNameById[item.device_id] ?? "").toLowerCase()
          : "";
        if (!matchTemplate && !matchSession && !devName.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [outputs, deviceFilter, statusFilter, searchQuery, nowMs, deviceNameById]);

  const totalPages = Math.max(1, Math.ceil(filteredOutputs.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, deviceFilter, statusFilter, pageSize]);

  const pagedOutputs = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredOutputs.slice(start, start + pageSize);
  }, [filteredOutputs, safePage, pageSize]);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/tenant/shared-outputs", {
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        outputs?: SharedOutput[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || t("outputs.refreshFailed"));
      }
      setLoadError(null);
      setOutputs(data.outputs ?? []);
      setNowMs(Date.now());
    } catch (err) {
      const message =
        err instanceof Error ? err.message : t("outputs.refreshFailed");
      setLoadError(message);
      showToast(message, "error");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSyncFromR2() {
    setSyncingR2(true);
    try {
      const res = await fetch("/api/tenant/shared-outputs/sync", {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as {
        syncedCount?: number;
        totalR2Sessions?: number;
        outputs?: SharedOutput[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || t("outputs.syncFailed"));
      }
      setLoadError(null);
      setOutputs(data.outputs ?? []);
      setNowMs(Date.now());
      const synced = data.syncedCount ?? 0;
      const total = data.totalR2Sessions ?? 0;
      showToast(
        synced > 0
          ? t("outputs.syncImported", { count: synced })
          : t("outputs.syncDone", { count: total }),
        "success"
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : t("outputs.syncFailed");
      setLoadError(message);
      showToast(message, "error");
    } finally {
      setSyncingR2(false);
    }
  }

  async function handleCopyShareUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      showToast(t("outputs.copySuccess"), "success");
    } catch {
      showToast(t("outputs.copyFailed"), "error");
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/tenant/shared-outputs/${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" }
      );
      const data = (await res.json().catch(() => ({}))) as {
        deleted?: boolean;
        deletedObjectsCount?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || t("outputs.deleteFailed"));
      }
      setOutputs((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      if (previewTarget?.id === deleteTarget.id) {
        setPreviewTarget(null);
      }
      setDeleteTarget(null);
      showToast(
        t("outputs.deleteSuccess", { count: data.deletedObjectsCount ?? 0 }),
        "success"
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("outputs.deleteFailed"),
        "error"
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {loadError && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="flex items-start gap-3 p-4 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="flex flex-col gap-0.5">
              <span className="font-semibold">
                {t("outputs.loadErrorTitle")}
              </span>
              <span className="text-xs opacity-90">{loadError}</span>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              {t("outputs.totalOutputs")}
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-foreground">
              {summary.total}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              {t("outputs.activeLinks")}
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
              {summary.activeCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              {t("outputs.expired")}
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-muted-foreground">
              {summary.expiredCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              {t("outputs.totalSize")}
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-foreground">
              {formatBytes(summary.totalBytes)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("outputs.searchPlaceholder")}
                className="pl-9"
              />
            </div>

            <div className="relative sm:w-56">
              <select
                aria-label={t("outputs.filterDeviceAria")}
                value={deviceFilter}
                onChange={(e) => setDeviceFilter(e.target.value)}
                className="h-10 w-full cursor-pointer appearance-none rounded-[10px] border border-input bg-background pl-3 pr-9 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">{t("outputs.allDevices")}</option>
                {devices.map((dev) => (
                  <option key={dev.id} value={dev.id}>
                    {dev.device_name}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <HigSegmented<StatusFilter>
              ariaLabel={t("outputs.filterStatusAria")}
              size="md"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: t("outputs.all") },
                { value: "active", label: t("outputs.active") },
                { value: "expired", label: t("outputs.expired") },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-[9px] border border-border bg-muted/50 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("gallery")}
                  aria-label={t("outputs.galleryAria")}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-[7px] px-2.5 text-xs font-semibold transition-colors ${
                    viewMode === "gallery"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  {t("outputs.gallery")}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label={t("outputs.listAria")}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-[7px] px-2.5 text-xs font-semibold transition-colors ${
                    viewMode === "list"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  {t("outputs.list")}
                </button>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSyncFromR2}
                disabled={syncingR2}
                className="h-9 rounded-[10px]"
              >
                <CloudDownload
                  className={`h-3.5 w-3.5 ${syncingR2 ? "animate-pulse" : ""}`}
                />
                {syncingR2 ? t("outputs.syncing") : t("outputs.syncR2")}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={refreshing}
                className="h-9 rounded-[10px]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                {t("outputs.reload")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {pagedOutputs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <Images className="h-10 w-10 text-muted-foreground/50" />
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-foreground">
                {t("outputs.emptyTitle")}
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                {t("outputs.emptyDesc")}
              </p>
            </div>
            {outputs.length === 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSyncFromR2}
                disabled={syncingR2}
                className="mt-1 rounded-[10px]"
              >
                <CloudDownload className="h-4 w-4" />
                {syncingR2 ? t("outputs.syncing") : t("outputs.syncFromR2")}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : viewMode === "gallery" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pagedOutputs.map((item) => {
            const active = isOutputActive(item.expires_at, nowMs);
            const deviceName = item.device_id
              ? (deviceNameById[item.device_id] ?? t("outputs.deviceDeleted"))
              : "-";
            const mediaSummary = formatMediaSummary(item, t);

            return (
              <Card
                key={item.id}
                className="flex flex-col overflow-hidden transition-colors hover:border-primary/40"
              >
                <button
                  type="button"
                  onClick={() => setPreviewTarget(item)}
                  className="group relative aspect-[4/3] w-full overflow-hidden border-b border-border bg-muted/30 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <OutputThumbnail
                    url={item.strip_url}
                    alt={item.template_name}
                    expired={!active}
                    className="h-full w-full transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                </button>

                <CardContent className="flex flex-1 flex-col gap-2.5 p-4">
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-bold text-foreground">
                        {item.template_name}
                      </h3>
                      <span className="shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground">
                        {formatBytes(item.total_size_bytes)}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {deviceName} &bull; {formatWibDateTime(item.created_at, locale)}
                    </p>
                    <p className="truncate font-mono text-[11px] text-muted-foreground/80">
                      {item.session_id}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-muted-foreground">
                      {mediaSummary}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 font-semibold ${
                        active
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          active ? "bg-emerald-500" : "bg-muted-foreground/50"
                        }`}
                      />
                      {formatRemaining(item.expires_at, nowMs, t)}
                    </span>
                  </div>

                  <div className="mt-auto flex items-center gap-1.5 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopyShareUrl(item.share_url)}
                      className="h-8 flex-1 text-xs"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {t("outputs.copyLink")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPreviewTarget(item)}
                      aria-label={t("outputs.previewAria")}
                      className="h-8 px-2.5"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      asChild
                      aria-label={t("outputs.openShareAria")}
                      className="h-8 px-2.5"
                    >
                      <a
                        href={item.share_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={t("outputs.deleteAria")}
                      className="h-8 px-2.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("outputs.colPreview")}</TableHead>
                <TableHead>{t("outputs.colTemplateSession")}</TableHead>
                <TableHead>{t("outputs.colDevice")}</TableHead>
                <TableHead>{t("outputs.colMedia")}</TableHead>
                <TableHead>{t("outputs.colSize")}</TableHead>
                <TableHead>{t("outputs.colStatus")}</TableHead>
                <TableHead>{t("outputs.colTime")}</TableHead>
                <TableHead className="text-right">{t("outputs.colAction")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedOutputs.map((item) => {
                const active = isOutputActive(item.expires_at, nowMs);
                const deviceName = item.device_id
                  ? (deviceNameById[item.device_id] ?? t("outputs.deviceDeleted"))
                  : "-";
                const mediaSummary = formatMediaSummary(item, t);

                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setPreviewTarget(item)}
                        className="h-12 w-12 overflow-hidden rounded-lg border border-border bg-muted/30"
                      >
                        <OutputThumbnail
                          url={item.strip_url}
                          alt={item.template_name}
                          expired={!active}
                          className="h-full w-full"
                        />
                      </button>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-semibold text-foreground">
                          {item.template_name}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {item.session_id}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {deviceName}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {mediaSummary}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums text-muted-foreground">
                      {formatBytes(item.total_size_bytes)}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold ${
                          active
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-muted-foreground"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            active ? "bg-emerald-500" : "bg-muted-foreground/50"
                          }`}
                        />
                        {formatRemaining(item.expires_at, nowMs, t)}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs tabular-nums text-muted-foreground">
                      {formatWibDateTime(item.created_at, locale)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCopyShareUrl(item.share_url)}
                          aria-label={t("outputs.copyLink")}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setPreviewTarget(item)}
                          aria-label={t("outputs.previewShort")}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          asChild
                          aria-label={t("outputs.openShareAria")}
                        >
                          <a
                            href={item.share_url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={t("outputs.deleteShort")}
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <DataTablePagination
        totalItems={filteredOutputs.length}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        currentPage={safePage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
        pageSizeOptions={[12, 24, 48, 96]}
      />

      <Dialog
        open={Boolean(previewTarget)}
        onOpenChange={(open) => {
          if (!open) setPreviewTarget(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {previewTarget && (
            <>
              <DialogHeader>
                <DialogTitle>{previewTarget.template_name}</DialogTitle>
                <DialogDescription>
                  {t("outputs.sessionId")}{" "}
                  <span className="font-mono">{previewTarget.session_id}</span>
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-4">
                <div className="overflow-hidden rounded-xl border border-border bg-muted/30">
                  <OutputThumbnail
                    url={previewTarget.strip_url}
                    alt={previewTarget.template_name}
                    expired={
                      !isOutputActive(previewTarget.expires_at, nowMs)
                    }
                    className="max-h-[380px] w-full"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                  <div className="rounded-lg border border-border p-2.5">
                    <span className="text-muted-foreground">{t("outputs.device")}</span>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {previewTarget.device_id
                        ? (deviceNameById[previewTarget.device_id] ??
                          t("outputs.deviceDeleted"))
                        : t("outputs.deviceDeleted")}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-2.5">
                    <span className="text-muted-foreground">{t("outputs.created")}</span>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {formatWibDateTime(previewTarget.created_at, locale)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-2.5">
                    <span className="text-muted-foreground">{t("outputs.totalSizeLabel")}</span>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {formatBytes(previewTarget.total_size_bytes)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {previewTarget.strip_url && (
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={previewTarget.strip_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ImageIcon className="h-3.5 w-3.5" />
                        {t("outputs.photoStrip")}
                      </a>
                    </Button>
                  )}
                  {previewTarget.live_video_url && (
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={previewTarget.live_video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Film className="h-3.5 w-3.5" />
                        {t("outputs.liveVideo")}
                      </a>
                    </Button>
                  )}
                  {previewTarget.live_reel_url && (
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={previewTarget.live_reel_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Clapperboard className="h-3.5 w-3.5" />
                        {t("outputs.liveReel")}
                      </a>
                    </Button>
                  )}
                  {previewTarget.loop_gif_url && (
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={previewTarget.loop_gif_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {t("outputs.loopGif")}
                      </a>
                    </Button>
                  )}
                  {(previewTarget.photo_urls ?? []).map((photoUrl, idx) => (
                    <Button key={photoUrl} variant="outline" size="sm" asChild>
                      <a
                        href={photoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Images className="h-3.5 w-3.5" />
                        {t("outputs.photoN", { n: idx + 1 })}
                      </a>
                    </Button>
                  ))}
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleCopyShareUrl(previewTarget.share_url)}
                >
                  <Copy className="h-4 w-4" />
                  {t("outputs.copyLink")}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setDeleteTarget(previewTarget)}
                >
                  <Trash2 className="h-4 w-4" />
                  {t("outputs.deletePermanent")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("outputs.deleteTitle")}</DialogTitle>
            <DialogDescription>
              {t("outputs.deleteDescBefore")}{" "}
              <span className="font-mono font-semibold">
                {deleteTarget?.session_id}
              </span>{" "}
              {t("outputs.deleteDescAfter")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("outputs.deleting")}
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  {t("outputs.deletePermanent")}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
