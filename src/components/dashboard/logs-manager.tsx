"use client";

import { useEffect, useMemo, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { isDeviceOnline } from "@/lib/utils";
import { localeToBcp47, type Locale } from "@/lib/i18n/config";
import { formatUsageSummary } from "@/lib/usageLogFormat";
import type {
  CommandStatus,
  CommandType,
  DeviceCommand,
  DeviceUsageEventType,
  DeviceUsageLog,
  KioskDevice,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTablePagination } from "@/components/ui/data-table-pagination";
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
  ChevronDown,
  Search,
} from "lucide-react";

type LogTab = "usage" | "commands";
type UsageFilter = "all" | DeviceUsageEventType;
type CommandFilter = "all" | CommandStatus;
type Translate = (
  key: string,
  vars?: Record<string, string | number>
) => string;

function formatCommandLabel(
  commandType: CommandType,
  t: Translate,
  payload?: Record<string, unknown> | null
): string {
  switch (commandType) {
    case "grant_free_session": {
      const count = Math.max(1, Number(payload?.count) || 1);
      return t("logs.cmdFreeSessions", { count });
    }
    case "reset_to_idle":
      return t("logs.cmdResetScreen");
    case "test_print":
      return t("logs.cmdTestPrint");
    case "reprint_last":
      return t("logs.cmdReprintLast");
    case "test_camera":
      return t("logs.cmdTestCamera");
    case "reload_ui":
      return t("logs.cmdReloadUi");
    case "restart_app":
      return t("logs.cmdRestartApp");
    case "unlock_settings": {
      const mins = Math.max(1, Number(payload?.minutes) || 5);
      return t("logs.cmdUnlockSettings", { mins });
    }
    case "force_logout":
      return t("logs.cmdForceLogout");
    case "sync_local_templates":
      return t("logs.cmdSyncTemplates");
    case "update_hardware_settings": {
      if (
        payload?.brandingOptions &&
        !payload?.cameraSettings &&
        !payload?.printerSettings &&
        !payload?.exportSettings &&
        !payload?.kioskOptions
      ) {
        return t("logs.cmdUpdateBranding");
      }
      if (
        payload?.kioskOptions &&
        !payload?.cameraSettings &&
        !payload?.printerSettings &&
        !payload?.exportSettings &&
        !payload?.brandingOptions
      ) {
        const options = payload.kioskOptions;
        const kioskActive =
          options && typeof options === "object" && !Array.isArray(options)
            ? (options as Record<string, unknown>).kioskActive
            : null;
        if (kioskActive === true) return t("logs.cmdEnterKioskMode");
        if (kioskActive === false) return t("logs.cmdExitKioskMode");
        return t("logs.cmdUpdateKioskMode");
      }
      if (
        payload?.exportSettings &&
        !payload?.cameraSettings &&
        !payload?.printerSettings &&
        !payload?.kioskOptions
      ) {
        return t("logs.cmdUpdateExport");
      }
      if (payload?.cameraSettings && !payload?.printerSettings) {
        return t("logs.cmdUpdateCamera");
      }
      if (payload?.printerSettings && !payload?.cameraSettings) {
        return t("logs.cmdUpdatePrinter");
      }
      return t("logs.cmdUpdateHardware");
    }
  }
}

function formatWibShort(iso: string | null, locale: Locale): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString(localeToBcp47(locale), {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatUptime(
  seconds: number | null | undefined,
  t: Translate
): string {
  if (seconds == null || seconds < 0) return "-";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return t("logs.uptimeHourMin", { hrs, mins });
  return t("logs.uptimeMin", { mins });
}

function formatDiskGb(mb: number | null | undefined): string {
  if (mb == null || mb < 0) return "-";
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb} MB`;
}

function usageEventMeta(
  eventType: DeviceUsageEventType,
  t: Translate
): {
  label: string;
  badgeClass: string;
} {
  switch (eventType) {
    case "print":
      return {
        label: t("logs.eventPrint"),
        badgeClass: "bg-[var(--accent-soft)] text-primary",
      };
    case "online":
      return {
        label: t("logs.eventOnline"),
        badgeClass: "bg-[hsl(var(--ok-bg))] text-[hsl(var(--ok-fg))]",
      };
    case "offline":
      return {
        label: t("logs.eventOffline"),
        badgeClass: "bg-secondary text-muted-foreground",
      };
    case "mode_change":
      return {
        label: t("logs.eventMode"),
        badgeClass: "bg-[hsl(var(--warn-bg))] text-[hsl(var(--warn-fg))]",
      };
    case "hardware_alert":
      return {
        label: t("logs.eventAlert"),
        badgeClass: "bg-[hsl(var(--err-bg))] text-destructive",
      };
    case "session":
      return {
        label: t("logs.eventSession"),
        badgeClass: "bg-[var(--accent-soft)] text-primary",
      };
    case "heartbeat":
    default:
      return {
        label: t("logs.eventSnapshot"),
        badgeClass: "bg-secondary text-muted-foreground",
      };
  }
}

function formatUsageDetail(
  metadata: Record<string, unknown> | null,
  t: Translate
): string {
  const m = metadata || {};
  const parts: string[] = [];
  if (typeof m.diskFreeMb === "number") {
    parts.push(t("logs.disk", { value: formatDiskGb(m.diskFreeMb) }));
  }
  if (typeof m.uptimeSeconds === "number") {
    parts.push(t("logs.uptime", { value: formatUptime(m.uptimeSeconds, t) }));
  }
  if (typeof m.printerName === "string" && m.printerName) {
    parts.push(m.printerName);
  }
  if (typeof m.templateName === "string" && m.templateName) {
    parts.push(m.templateName);
  }
  if (typeof m.orderId === "string" && m.orderId) {
    parts.push(m.orderId);
  }
  if (typeof m.voucherCode === "string" && m.voucherCode) {
    parts.push(m.voucherCode);
  }
  return parts.length > 0 ? parts.join(" · ") : "-";
}

function commandStatusText(
  status: CommandStatus,
  t: Translate
): {
  label: string;
  className: string;
} {
  switch (status) {
    case "acknowledged":
      return {
        label: t("logs.statusAcknowledged"),
        className: "text-[hsl(var(--ok-fg))]",
      };
    case "pending":
      return {
        label: t("logs.statusPending"),
        className: "text-[hsl(var(--warn-fg))]",
      };
    case "expired":
      return {
        label: t("logs.statusExpired"),
        className: "text-muted-foreground",
      };
  }
}

export function LogsManager({
  tenantId,
  initialDevices,
  initialCommands,
  initialUsageLogs,
}: {
  tenantId: string;
  initialDevices: KioskDevice[];
  initialCommands: DeviceCommand[];
  initialUsageLogs: DeviceUsageLog[];
}) {
  const { t, locale } = useI18n();
  const [devices, setDevices] = useState<KioskDevice[]>(initialDevices);
  const [commands, setCommands] = useState<DeviceCommand[]>(initialCommands);
  const [usageLogs, setUsageLogs] =
    useState<DeviceUsageLog[]>(initialUsageLogs);
  const [activeTab, setActiveTab] = useState<LogTab>("usage");
  const [query, setQuery] = useState("");
  const [deviceFilter, setDeviceFilter] = useState<string>("all");
  const [usageFilter, setUsageFilter] = useState<UsageFilter>("all");
  const [commandFilter, setCommandFilter] = useState<CommandFilter>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [busyCmdId, setBusyCmdId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setPage(1);
  }, [activeTab, query, deviceFilter, usageFilter, commandFilter, pageSize]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel(`logs:${tenantId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "device_usage_logs",
          filter: `tenant_id=eq.${tenantId}`,
        },
        (payload) => {
          const added = payload.new as DeviceUsageLog;
          setUsageLogs((prev) =>
            prev.some((l) => l.id === added.id)
              ? prev
              : [added, ...prev].slice(0, 250)
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "device_commands",
          filter: `tenant_id=eq.${tenantId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const added = payload.new as DeviceCommand;
            setCommands((prev) =>
              prev.some((c) => c.id === added.id)
                ? prev
                : [added, ...prev].slice(0, 250)
            );
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as DeviceCommand;
            setCommands((prev) =>
              prev.map((c) => (c.id === updated.id ? updated : c))
            );
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "kiosk_devices",
          filter: `tenant_id=eq.${tenantId}`,
        },
        (payload) => {
          const updated = payload.new as KioskDevice;
          setDevices((prev) =>
            prev.map((d) => (d.id === updated.id ? updated : d))
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tenantId]);

  const deviceNameById = useMemo(
    () => new Map(devices.map((d) => [d.id, d.device_name])),
    [devices]
  );

  const filteredDevices = useMemo(
    () =>
      deviceFilter === "all"
        ? devices
        : devices.filter((d) => d.id === deviceFilter),
    [devices, deviceFilter]
  );

  const usageCounts = useMemo(() => {
    const counts: Record<UsageFilter, number> = {
      all: 0,
      print: 0,
      online: 0,
      offline: 0,
      mode_change: 0,
      hardware_alert: 0,
      session: 0,
      heartbeat: 0,
    };
    for (const log of usageLogs) {
      if (deviceFilter !== "all" && log.device_id !== deviceFilter) continue;
      counts.all += 1;
      counts[log.event_type] += 1;
    }
    return counts;
  }, [usageLogs, deviceFilter]);

  const filteredUsageLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return usageLogs.filter((log) => {
      if (deviceFilter !== "all" && log.device_id !== deviceFilter) return false;
      if (usageFilter !== "all" && log.event_type !== usageFilter) return false;
      if (q) {
        const devName = (deviceNameById.get(log.device_id) ?? "").toLowerCase();
        const summary = formatUsageSummary(log, t).toLowerCase();
        if (
          !summary.includes(q) &&
          !log.summary.toLowerCase().includes(q) &&
          !devName.includes(q) &&
          !log.event_type.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [usageLogs, deviceFilter, usageFilter, query, deviceNameById, t]);

  const commandCounts = useMemo(() => {
    const counts: Record<CommandFilter, number> = {
      all: 0,
      pending: 0,
      acknowledged: 0,
      expired: 0,
    };
    for (const cmd of commands) {
      if (deviceFilter !== "all" && cmd.device_id !== deviceFilter) continue;
      counts.all += 1;
      counts[cmd.status] += 1;
    }
    return counts;
  }, [commands, deviceFilter]);

  const filteredCommands = useMemo(() => {
    const q = query.trim().toLowerCase();
    return commands.filter((cmd) => {
      if (deviceFilter !== "all" && cmd.device_id !== deviceFilter) return false;
      if (commandFilter !== "all" && cmd.status !== commandFilter) return false;
      if (q) {
        const devName = (deviceNameById.get(cmd.device_id) ?? "").toLowerCase();
        const label = formatCommandLabel(
          cmd.command_type,
          t,
          cmd.payload
        ).toLowerCase();
        const note =
          typeof cmd.payload?.note === "string"
            ? cmd.payload.note.toLowerCase()
            : "";
        if (!label.includes(q) && !devName.includes(q) && !note.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [commands, deviceFilter, commandFilter, query, deviceNameById, t]);

  const activeCount =
    activeTab === "usage" ? filteredUsageLogs.length : filteredCommands.length;
  const totalPages = Math.max(1, Math.ceil(activeCount / pageSize));
  const currentPage = Math.min(page, totalPages);

  const paginatedUsageLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredUsageLogs.slice(start, start + pageSize);
  }, [filteredUsageLogs, currentPage, pageSize]);

  const paginatedCommands = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCommands.slice(start, start + pageSize);
  }, [filteredCommands, currentPage, pageSize]);

  async function cancelCommand(cmd: DeviceCommand) {
    setBusyCmdId(cmd.id);
    try {
      const res = await fetch(`/api/devices/commands/${cmd.id}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => ({}))) as {
        command?: DeviceCommand;
        alreadyResolved?: boolean;
        error?: string;
      };
      if (res.status === 404) {
        setCommands((prev) => prev.filter((c) => c.id !== cmd.id));
        showToast(t("logs.commandInactive"), "info");
        return;
      }
      if (!res.ok || !json.command) {
        throw new Error(json.error || t("logs.cancelFailed"));
      }
      setCommands((prev) =>
        prev.map((c) => (c.id === json.command!.id ? json.command! : c))
      );
      if (json.alreadyResolved) {
        showToast(
          json.command.status === "acknowledged"
            ? t("logs.commandAcknowledged", {
                command: formatCommandLabel(cmd.command_type, t, cmd.payload),
              })
            : t("logs.commandExpired", {
                command: formatCommandLabel(cmd.command_type, t, cmd.payload),
              }),
          "info"
        );
      } else {
        showToast(
          t("logs.commandCancelled", {
            command: formatCommandLabel(cmd.command_type, t, cmd.payload),
          }),
          "success"
        );
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("logs.cancelFailed"),
        "error"
      );
    } finally {
      setBusyCmdId(null);
    }
  }

  const usageFilterPills: Array<{ value: UsageFilter; label: string }> = [
    { value: "all", label: t("logs.filterAll") },
    { value: "print", label: t("logs.eventPrint") },
    { value: "session", label: t("logs.eventSession") },
    { value: "online", label: t("logs.eventOnline") },
    { value: "offline", label: t("logs.eventOffline") },
    { value: "mode_change", label: t("logs.eventMode") },
    { value: "hardware_alert", label: t("logs.eventAlert") },
    { value: "heartbeat", label: t("logs.eventSnapshot") },
  ];

  const commandFilterPills: Array<{ value: CommandFilter; label: string }> = [
    { value: "all", label: t("logs.filterAll") },
    { value: "pending", label: t("logs.statusPending") },
    { value: "acknowledged", label: t("logs.statusAcknowledged") },
    { value: "expired", label: t("logs.statusExpired") },
  ];

  return (
    <div className="space-y-4">
      {/* Standardized Toolbar Card */}
      <div className="flex flex-col gap-3 rounded-[12px] border border-border bg-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={t("logs.searchPlaceholder")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-12 rounded-[12px] pl-11 text-sm"
            />
          </div>

          {devices.length > 0 && (
            <div className="relative w-full sm:w-56">
              <select
                aria-label={t("logs.filterDeviceAria")}
                value={deviceFilter}
                onChange={(e) => setDeviceFilter(e.target.value)}
                className="h-12 w-full cursor-pointer appearance-none truncate rounded-[12px] border border-input bg-background pl-3.5 pr-9 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">{t("logs.allDevices")}</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.device_name}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {activeTab === "usage"
            ? usageFilterPills.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setUsageFilter(item.value)}
                  className={`touch-filter-pill tabular-nums ${
                    usageFilter === item.value ? "is-active" : ""
                  }`}
                >
                  {item.label} ({usageCounts[item.value]})
                </button>
              ))
            : commandFilterPills.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setCommandFilter(item.value)}
                  className={`touch-filter-pill tabular-nums ${
                    commandFilter === item.value ? "is-active" : ""
                  }`}
                >
                  {item.label} ({commandCounts[item.value]})
                </button>
              ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-full overflow-x-auto">
            <HigSegmented
              ariaLabel={t("logs.categoryAria")}
              value={activeTab}
              onChange={setActiveTab}
              options={[
                {
                  value: "usage",
                  label: t("logs.usageTab", { count: usageCounts.all }),
                },
                {
                  value: "commands",
                  label: t("logs.commandsTab", { count: commandCounts.all }),
                },
              ]}
            />
          </div>

          <p className="text-xs font-medium text-muted-foreground tabular-nums">
            {t("logs.entriesShown", { count: activeCount })}
          </p>
        </div>
      </div>

      {activeTab === "usage" ? (
        <>
          {/* Live Machine Telemetry Summary */}
          {filteredDevices.length > 0 && (
            <div
              className={`grid grid-cols-1 gap-3 ${
                filteredDevices.length > 1 ? "sm:grid-cols-2" : ""
              }`}
            >
              {filteredDevices.map((d) => {
                const online = isDeviceOnline(d.last_seen_at, nowMs);
                const remainingPaper =
                  d.paper_capacity > 0
                    ? Math.max(0, d.paper_capacity - d.print_count)
                    : null;
                return (
                  <Card key={d.id}>
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-foreground">
                            {d.device_name}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {d.os_platform || t("logs.desktopFallback")}
                            {d.app_version ? ` · v${d.app_version}` : ""}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            online
                              ? "bg-[hsl(var(--ok-bg))] text-[hsl(var(--ok-fg))]"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {online ? t("logs.online") : t("logs.offline")}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-2 rounded-[10px] border border-border bg-secondary/40 p-2.5 text-center">
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                            {t("logs.prints")}
                          </p>
                          <p className="text-sm font-bold tabular-nums text-foreground">
                            {d.print_count}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                            {t("logs.paper")}
                          </p>
                          <p className="text-sm font-bold tabular-nums text-foreground">
                            {remainingPaper !== null ? `~${remainingPaper}` : "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                            {t("logs.diskLabel")}
                          </p>
                          <p className="text-sm font-bold tabular-nums text-foreground">
                            {formatDiskGb(d.disk_free_mb)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                            {t("logs.uptimeLabel")}
                          </p>
                          <p className="text-sm font-bold tabular-nums text-foreground">
                            {formatUptime(d.uptime_seconds, t)}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {paginatedUsageLogs.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                {t("logs.emptyUsage")}
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="space-y-2.5 md:hidden">
                {paginatedUsageLogs.map((log) => {
                  const meta = usageEventMeta(log.event_type, t);
                  const devName =
                    deviceNameById.get(log.device_id) ?? t("logs.kioskFallback");
                  const detail = formatUsageDetail(log.metadata, t);
                  const summary = formatUsageSummary(log, t);
                  return (
                    <Card key={log.id}>
                      <CardContent className="space-y-2 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {formatWibShort(log.created_at, locale)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-foreground">
                          {summary}
                        </p>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{devName}</span>
                          {detail !== "-" && <span>{detail}</span>}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <div className="hidden overflow-hidden rounded-[12px] border border-border bg-card md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("logs.colType")}</TableHead>
                      <TableHead>{t("logs.colDevice")}</TableHead>
                      <TableHead>{t("logs.colSummary")}</TableHead>
                      <TableHead>{t("logs.colDetail")}</TableHead>
                      <TableHead>{t("logs.colTime")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedUsageLogs.map((log) => {
                      const meta = usageEventMeta(log.event_type, t);
                      const devName =
                        deviceNameById.get(log.device_id) ??
                        t("logs.kioskFallback");
                      return (
                        <TableRow key={log.id}>
                          <TableCell>
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </TableCell>
                          <TableCell className="text-sm font-medium">
                            {devName}
                          </TableCell>
                          <TableCell className="text-sm text-foreground">
                            {formatUsageSummary(log, t)}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            {formatUsageDetail(log.metadata, t)}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            {formatWibShort(log.created_at, locale)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </>
      ) : paginatedCommands.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t("logs.emptyCommands")}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-2.5 md:hidden">
            {paginatedCommands.map((cmd) => {
              const devName =
                deviceNameById.get(cmd.device_id) ?? t("logs.kioskFallback");
              const st = commandStatusText(cmd.status, t);
              const note =
                typeof cmd.payload?.note === "string" && cmd.payload.note
                  ? cmd.payload.note
                  : null;
              return (
                <Card key={cmd.id}>
                  <CardContent className="space-y-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-foreground">
                        {formatCommandLabel(cmd.command_type, t, cmd.payload)}
                      </span>
                      <span className={`text-xs font-semibold ${st.className}`}>
                        {st.label}
                      </span>
                    </div>
                    {note && (
                      <p className="text-xs text-muted-foreground">
                        &ldquo;{note}&rdquo;
                      </p>
                    )}
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{devName}</span>
                      <span className="tabular-nums">
                        {formatWibShort(cmd.created_at, locale)}
                      </span>
                    </div>
                    {cmd.status === "pending" && (
                      <div className="flex justify-end pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={busyCmdId === cmd.id}
                          onClick={() => cancelCommand(cmd)}
                        >
                          {t("logs.cancel")}
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="hidden overflow-hidden rounded-[12px] border border-border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("logs.colCommand")}</TableHead>
                  <TableHead>{t("logs.colDevice")}</TableHead>
                  <TableHead>{t("logs.colStatus")}</TableHead>
                  <TableHead>{t("logs.colSent")}</TableHead>
                  <TableHead>{t("logs.colAcked")}</TableHead>
                  <TableHead className="text-right">{t("logs.colAction")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedCommands.map((cmd) => {
                  const devName =
                    deviceNameById.get(cmd.device_id) ?? t("logs.kioskFallback");
                  const st = commandStatusText(cmd.status, t);
                  const note =
                    typeof cmd.payload?.note === "string" && cmd.payload.note
                      ? cmd.payload.note
                      : null;
                  return (
                    <TableRow key={cmd.id}>
                      <TableCell>
                        <div className="text-sm font-medium text-foreground">
                          {formatCommandLabel(cmd.command_type, t, cmd.payload)}
                        </div>
                        {note && (
                          <div className="text-xs text-muted-foreground">
                            &ldquo;{note}&rdquo;
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">{devName}</TableCell>
                      <TableCell>
                        <span
                          className={`text-xs font-semibold ${st.className}`}
                        >
                          {st.label}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        {formatWibShort(cmd.created_at, locale)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        {formatWibShort(cmd.acknowledged_at, locale)}
                      </TableCell>
                      <TableCell className="text-right">
                        {cmd.status === "pending" ? (
                          <Button
                            type="button"
                            variant="outline"
                            disabled={busyCmdId === cmd.id}
                            onClick={() => cancelCommand(cmd)}
                          >
                            {t("logs.cancel")}
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <DataTablePagination
        totalItems={activeCount}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
}
