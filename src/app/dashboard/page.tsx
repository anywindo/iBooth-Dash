import Link from "next/link";
import { redirect } from "next/navigation";
import { localeToBcp47, type Locale } from "@/lib/i18n/config";
import { getServerTranslator } from "@/lib/i18n/server";
import { getDashboardContext } from "@/lib/dashboardAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatIdr, isDeviceOnline } from "@/lib/utils";
import type {
  CommandStatus,
  CommandType,
  DeviceCommand,
  KioskDevice,
  Transaction,
  TransactionStatus,
  Voucher,
} from "@/types/database";
import {
  RevenueAnalytics,
  type DailyRevenuePoint,
  type DeviceRevenuePoint,
} from "@/components/dashboard/revenue-analytics";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  HigSettingsHeader,
  HigSettingsPane,
  HigSettingsRow,
  HigSettingsSection,
} from "@/components/ui/hig-settings";
import {
  AlertTriangle,
  CheckCircle2,
  MonitorSmartphone,
  Printer,
  ReceiptText,
  Terminal,
  TicketPercent,
  Wallet,
} from "lucide-react";

export const dynamic = "force-dynamic";

function getWibDateStr(date: Date): string {
  const wib = new Date(date.getTime() + 7 * 3600 * 1000);
  return wib.toISOString().slice(0, 10);
}

function getJakartaStartOfTodayIso(): string {
  return new Date(`${getWibDateStr(new Date())}T00:00:00+07:00`).toISOString();
}

function getJakartaStartOf30DaysAgoIso(): string {
  const todayWib = getWibDateStr(new Date());
  const todayStartMs = new Date(`${todayWib}T00:00:00+07:00`).getTime();
  return new Date(todayStartMs - 29 * 86_400_000).toISOString();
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

function txStatusTextClass(status: TransactionStatus): string {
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

function formatCommandType(
  type: CommandType,
  t: (key: string) => string
): string {
  return t(`overview.cmd.${type}`);
}

function formatCommandStatus(
  status: CommandStatus,
  t: (key: string) => string
): {
  label: string;
  className: string;
} {
  switch (status) {
    case "acknowledged":
      return {
        label: t("overview.cmdStatus.acknowledged"),
        className: "text-[hsl(var(--ok-fg))]",
      };
    case "pending":
      return {
        label: t("overview.cmdStatus.pending"),
        className: "text-[hsl(var(--warn-fg))]",
      };
    case "expired":
      return {
        label: t("overview.cmdStatus.expired"),
        className: "text-muted-foreground",
      };
  }
}

function formatVoucherDiscount(
  v: Pick<Voucher, "discount_type" | "discount_value">,
  t: (key: string) => string
): string {
  if (v.discount_type === "free") return t("overview.free");
  if (v.discount_type === "percent") return `${v.discount_value}%`;
  return formatIdr(v.discount_value);
}

function isHardwareIssue(status: string | null | undefined): boolean {
  if (!status) return false;
  const s = status.toLowerCase();
  return s === "error" || s === "disconnected" || s === "offline";
}

export default async function DashboardOverviewPage() {
  const ctx = await getDashboardContext({ autoProvision: true });
  if (!ctx) redirect("/login");
  const { t, locale } = await getServerTranslator();

  const admin = createSupabaseAdminClient();
  const startOfTodayIso = getJakartaStartOfTodayIso();
  const startOf30dIso = getJakartaStartOf30DaysAgoIso();

  const [devicesRes, paid30dRes, payCfgRes, recentTxRes, vouchersRes, recentCmdsRes] =
    await Promise.all([
      admin
        .from("kiosk_devices")
        .select("*")
        .eq("tenant_id", ctx.tenant.id)
        .order("created_at", { ascending: false })
        .returns<KioskDevice[]>(),
      admin
        .from("transactions")
        .select("id, amount_idr, paid_at, transaction_type, device_id")
        .eq("tenant_id", ctx.tenant.id)
        .eq("status", "paid")
        .gte("paid_at", startOf30dIso)
        .returns<
          Pick<
            Transaction,
            "id" | "amount_idr" | "paid_at" | "transaction_type" | "device_id"
          >[]
        >(),
      admin
        .from("tenant_payment_configs")
        .select("is_enabled, environment")
        .eq("tenant_id", ctx.tenant.id)
        .maybeSingle<{ is_enabled: boolean; environment: string }>(),
      admin
        .from("transactions")
        .select(
          "id, order_id, amount_idr, status, transaction_type, device_id, created_at, paid_at"
        )
        .eq("tenant_id", ctx.tenant.id)
        .order("created_at", { ascending: false })
        .limit(5)
        .returns<
          Pick<
            Transaction,
            | "id"
            | "order_id"
            | "amount_idr"
            | "status"
            | "transaction_type"
            | "device_id"
            | "created_at"
            | "paid_at"
          >[]
        >(),
      admin
        .from("vouchers")
        .select(
          "id, code, discount_type, discount_value, max_uses, used_count, is_active, expires_at"
        )
        .eq("tenant_id", ctx.tenant.id)
        .order("created_at", { ascending: false })
        .limit(20)
        .returns<
          Pick<
            Voucher,
            | "id"
            | "code"
            | "discount_type"
            | "discount_value"
            | "max_uses"
            | "used_count"
            | "is_active"
            | "expires_at"
          >[]
        >(),
      admin
        .from("device_commands")
        .select("id, device_id, command_type, status, created_at")
        .eq("tenant_id", ctx.tenant.id)
        .order("created_at", { ascending: false })
        .limit(4)
        .returns<
          Pick<
            DeviceCommand,
            "id" | "device_id" | "command_type" | "status" | "created_at"
          >[]
        >(),
    ]);

  const devices = devicesRes.data ?? [];
  const paid30d = paid30dRes.data ?? [];
  const recentTx = recentTxRes.data ?? [];
  const allVouchers = vouchersRes.data ?? [];
  const recentCmds = recentCmdsRes.data ?? [];

  const todayStartMs = new Date(startOfTodayIso).getTime();
  const paidToday = paid30d.filter(
    (tx) => tx.paid_at && new Date(tx.paid_at).getTime() >= todayStartMs
  );
  const payCfg = payCfgRes.data;

  const dailyMap = new Map<string, DailyRevenuePoint>();
  for (let i = 29; i >= 0; i -= 1) {
    const dayDate = new Date(todayStartMs - i * 86_400_000);
    const dateKey = getWibDateStr(dayDate);
    const label = dayDate.toLocaleDateString(localeToBcp47(locale), {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
    });
    dailyMap.set(dateKey, {
      dateKey,
      label,
      totalIdr: 0,
      count: 0,
      sessionIdr: 0,
      reprintIdr: 0,
    });
  }

  const deviceNameById = new Map(devices.map((d) => [d.id, d.device_name]));
  const deviceRevMap = new Map<string, DeviceRevenuePoint>();

  for (const tx of paid30d) {
    if (tx.paid_at) {
      const dateKey = getWibDateStr(new Date(tx.paid_at));
      const point = dailyMap.get(dateKey);
      if (point) {
        point.totalIdr += tx.amount_idr;
        point.count += 1;
        if (tx.transaction_type === "reprint") {
          point.reprintIdr += tx.amount_idr;
        } else {
          point.sessionIdr += tx.amount_idr;
        }
      }
    }

    const devKey = tx.device_id ?? "__unbound__";
    const devEntry = deviceRevMap.get(devKey) ?? {
      deviceId: devKey,
      deviceName: tx.device_id
        ? deviceNameById.get(tx.device_id) ?? t("overview.kioskFallback")
        : t("overview.unboundDevice"),
      totalIdr: 0,
      count: 0,
    };
    devEntry.totalIdr += tx.amount_idr;
    devEntry.count += 1;
    deviceRevMap.set(devKey, devEntry);
  }

  const dailySeries30d = Array.from(dailyMap.values());
  const deviceRevenue30d = Array.from(deviceRevMap.values()).sort(
    (a, b) => b.totalIdr - a.totalIdr
  );

  const onlineCount = devices.filter((d) => isDeviceOnline(d.last_seen_at)).length;
  const offlineDevices = devices.filter((d) => !isDeviceOnline(d.last_seen_at));
  const revenueToday = paidToday.reduce((sum, tx) => sum + tx.amount_idr, 0);
  const sessionTodayCount = paidToday.filter(
    (tx) => tx.transaction_type !== "reprint"
  ).length;
  const reprintTodayCount = paidToday.length - sessionTodayCount;

  const yesterdayRevenue =
    dailySeries30d.length >= 2
      ? dailySeries30d[dailySeries30d.length - 2].totalIdr
      : 0;
  const avgTicket =
    paidToday.length > 0 ? Math.round(revenueToday / paidToday.length) : 0;

  let revenueSubtitle = t("overview.paidStatus");
  if (yesterdayRevenue > 0) {
    const pct = Math.round(
      ((revenueToday - yesterdayRevenue) / yesterdayRevenue) * 100
    );
    revenueSubtitle = t("overview.vsYesterday", {
      pct: pct >= 0 ? `+${pct}` : pct,
    });
  } else if (paidToday.length > 0) {
    revenueSubtitle = t("overview.avgTicket", { amount: formatIdr(avgTicket) });
  }

  const totalPaperCapacity = devices.reduce(
    (sum, d) => sum + Math.max(0, d.paper_capacity),
    0
  );
  const totalPrints = devices.reduce(
    (sum, d) => sum + Math.max(0, d.print_count),
    0
  );
  const totalRemainingPaper = devices.reduce(
    (sum, d) =>
      sum +
      (d.paper_capacity > 0
        ? Math.max(0, d.paper_capacity - d.print_count)
        : 0),
    0
  );

  const maintenanceDevices = devices.filter((d) => d.maintenance_mode);
  const inactiveLicenseDevices = devices.filter(
    (d) => d.license_status !== "active"
  );
  const paperThreshold = ctx.tenant.alert_low_paper_threshold ?? 15;
  const lowPaperDevices = devices.filter(
    (d) =>
      d.paper_capacity > 0 && d.paper_capacity - d.print_count <= paperThreshold
  );
  const lowDiskDevices = devices.filter(
    (d) => d.disk_free_mb != null && d.disk_free_mb < 1024
  );
  const hardwareIssueDevices = devices.filter(
    (d) =>
      isDeviceOnline(d.last_seen_at) &&
      (isHardwareIssue(d.camera_status) || isHardwareIssue(d.printer_status))
  );

  const nowMs = Date.now();
  const activeVouchers = allVouchers.filter((v) => {
    if (!v.is_active) return false;
    if (v.used_count >= v.max_uses) return false;
    if (v.expires_at && new Date(v.expires_at).getTime() <= nowMs) return false;
    return true;
  });
  const totalVoucherUses = allVouchers.reduce(
    (sum, v) => sum + v.used_count,
    0
  );

  const allClear =
    Boolean(payCfg?.is_enabled) &&
    offlineDevices.length === 0 &&
    maintenanceDevices.length === 0 &&
    inactiveLicenseDevices.length === 0 &&
    lowPaperDevices.length === 0 &&
    lowDiskDevices.length === 0 &&
    hardwareIssueDevices.length === 0;

  return (
    <HigSettingsPane>
      <HigSettingsHeader title={t("overview.title")} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-[0.04em] text-muted-foreground">
                {t("overview.devicesOnline")}
              </span>
              <MonitorSmartphone aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="text-3xl font-extrabold tracking-[-0.03em] text-foreground tabular-nums">
              {onlineCount} / {devices.length}
            </div>
            <p className="text-xs text-muted-foreground">
              {devices.length === 0
                ? t("overview.noDevices")
                : offlineDevices.length === 0
                  ? t("overview.allOnline")
                  : t("overview.offlineCount", { count: offlineDevices.length })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-[0.04em] text-muted-foreground">
                {t("overview.txToday")}
              </span>
              <ReceiptText aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="text-3xl font-extrabold tracking-[-0.03em] text-foreground tabular-nums">
              {paidToday.length}
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              {t("overview.sessionReprint", {
                sessions: sessionTodayCount,
                reprints: reprintTodayCount,
              })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-[0.04em] text-muted-foreground">
                {t("overview.revenueToday")}
              </span>
              <Wallet aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="text-3xl font-extrabold tracking-[-0.03em] text-foreground tabular-nums">
              {formatIdr(revenueToday)}
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              {revenueSubtitle}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-[0.04em] text-muted-foreground">
                {t("overview.paperPrints")}
              </span>
              <Printer aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="text-3xl font-extrabold tracking-[-0.03em] text-foreground tabular-nums">
              {totalPaperCapacity > 0
                ? t("overview.sheetsApprox", { count: totalRemainingPaper })
                : totalPrints}
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              {totalPaperCapacity > 0
                ? t("overview.printSummary", {
                    prints: totalPrints,
                    rest:
                      lowPaperDevices.length > 0
                        ? t("overview.needsRefill", {
                            count: lowPaperDevices.length,
                          })
                        : t("overview.paperSafe"),
                  })
                : t("overview.totalPrinted")}
            </p>
          </CardContent>
        </Card>
      </div>

      <RevenueAnalytics
        key={ctx.tenant.id}
        dailySeries30d={dailySeries30d}
        deviceRevenue30d={deviceRevenue30d}
      />

      <HigSettingsSection title={t("overview.alertsTitle")}>
        {!payCfg?.is_enabled && (
          <HigSettingsRow
            icon={<AlertTriangle className="h-4 w-4 text-[hsl(var(--warn-fg))]" />}
            label={t("overview.midtransOff")}
            description={t("overview.midtransOffDesc")}
          >
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/settings/payment">
                {t("overview.setupMidtrans")}
              </Link>
            </Button>
          </HigSettingsRow>
        )}

        {offlineDevices.length > 0 && (
          <HigSettingsRow
            icon={<AlertTriangle className="h-4 w-4 text-[hsl(var(--warn-fg))]" />}
            label={t("overview.offlineCount", { count: offlineDevices.length })}
            description={offlineDevices.map((d) => d.device_name).join(", ")}
          >
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/devices">{t("overview.checkDevices")}</Link>
            </Button>
          </HigSettingsRow>
        )}

        {hardwareIssueDevices.length > 0 && (
          <HigSettingsRow
            icon={<AlertTriangle className="h-4 w-4 text-destructive" />}
            label={t("overview.hardwareIssue")}
            description={hardwareIssueDevices
              .map((d) =>
                t("overview.hardwareDetail", {
                  name: d.device_name,
                  camera: d.camera_status,
                  printer: d.printer_status,
                })
              )
              .join(", ")}
          >
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/devices">{t("overview.checkHardware")}</Link>
            </Button>
          </HigSettingsRow>
        )}

        {maintenanceDevices.length > 0 && (
          <HigSettingsRow
            icon={<AlertTriangle className="h-4 w-4 text-[hsl(var(--warn-fg))]" />}
            label={t("overview.maintenanceCount", {
              count: maintenanceDevices.length,
            })}
            description={maintenanceDevices.map((d) => d.device_name).join(", ")}
          >
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/devices">{t("overview.checkDevices")}</Link>
            </Button>
          </HigSettingsRow>
        )}

        {inactiveLicenseDevices.length > 0 && (
          <HigSettingsRow
            icon={<AlertTriangle className="h-4 w-4 text-destructive" />}
            label={t("overview.inactiveLicense", {
              count: inactiveLicenseDevices.length,
            })}
            description={inactiveLicenseDevices.map((d) => d.device_name).join(", ")}
          >
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/devices">{t("overview.checkDevices")}</Link>
            </Button>
          </HigSettingsRow>
        )}

        {lowPaperDevices.length > 0 && (
          <HigSettingsRow
            icon={<AlertTriangle className="h-4 w-4 text-[hsl(var(--warn-fg))]" />}
            label={t("overview.lowPaper")}
            description={lowPaperDevices
              .map((d) =>
                t("overview.lowPaperDetail", {
                  name: d.device_name,
                  count: Math.max(0, d.paper_capacity - d.print_count),
                })
              )
              .join(", ")}
          >
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/devices">{t("overview.managePaper")}</Link>
            </Button>
          </HigSettingsRow>
        )}

        {lowDiskDevices.length > 0 && (
          <HigSettingsRow
            icon={<AlertTriangle className="h-4 w-4 text-destructive" />}
            label={t("overview.lowDisk")}
            description={lowDiskDevices
              .map((d) =>
                t("overview.diskLeft", {
                  name: d.device_name,
                  mb: d.disk_free_mb ?? 0,
                })
              )
              .join(", ")}
          >
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/devices">{t("overview.checkDevices")}</Link>
            </Button>
          </HigSettingsRow>
        )}

        {allClear && (
          <HigSettingsRow
            icon={<CheckCircle2 className="h-4 w-4 text-[hsl(var(--ok-fg))]" />}
            label={t("overview.allClear")}
            description={t("overview.allClearDesc")}
          />
        )}
      </HigSettingsSection>

      <HigSettingsSection
        title={t("overview.recentTx")}
        action={
          <Link
            href="/dashboard/transactions"
            className="inline-flex min-h-8 items-center rounded-md px-2 -mx-2 text-xs font-semibold text-primary hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t("overview.viewAll")}
          </Link>
        }
      >
        {recentTx.length === 0 ? (
          <HigSettingsRow
            label={t("overview.noTx")}
            description={t("overview.noTxDesc")}
          />
        ) : (
          recentTx.map((tx) => {
            const devName = tx.device_id
              ? deviceNameById.get(tx.device_id) ?? t("overview.kioskFallback")
              : t("overview.unboundDevice");
            const typeLabel =
              tx.transaction_type === "reprint"
                ? t("overview.reprint")
                : t("overview.session");
            return (
              <HigSettingsRow
                key={tx.id}
                label={
                  <span className="font-mono text-xs font-semibold">
                    {tx.order_id}
                  </span>
                }
                description={`${devName} · ${typeLabel} · ${formatWibShort(
                  tx.paid_at ?? tx.created_at,
                  locale
                )}`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold tabular-nums text-foreground">
                    {formatIdr(tx.amount_idr)}
                  </span>
                  <span
                    className={`text-xs font-semibold uppercase ${txStatusTextClass(
                      tx.status
                    )}`}
                  >
                    {tx.status}
                  </span>
                </div>
              </HigSettingsRow>
            );
          })
        )}
      </HigSettingsSection>

      <HigSettingsSection
        title={t("overview.deviceStatus")}
        action={
          devices.length > 0 ? (
            <Link
              href="/dashboard/devices"
              className="inline-flex min-h-8 items-center rounded-md px-2 -mx-2 text-xs font-semibold text-primary hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t("overview.manageAll")}
            </Link>
          ) : undefined
        }
      >
        {devices.length === 0 ? (
          <HigSettingsRow
            label={t("overview.noKiosk")}
            description={t("overview.noKioskDesc")}
          />
        ) : (
          devices.slice(0, 5).map((device) => {
            const online = isDeviceOnline(device.last_seen_at);
            const remainingPaper =
              device.paper_capacity > 0
                ? Math.max(0, device.paper_capacity - device.print_count)
                : null;

            return (
              <HigSettingsRow
                key={device.id}
                label={
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        online ? "bg-[hsl(var(--ok-fg))]" : "bg-input"
                      }`}
                    />
                    <span>{device.device_name}</span>
                  </span>
                }
                description={
                  <span className="font-mono text-[11px]">
                    {device.device_id}
                  </span>
                }
              >
                <div className="flex flex-wrap items-center gap-3">
                  {device.operation_mode === "free_event" && (
                    <span className="text-xs font-semibold text-primary">
                      {t("overview.freeEvent")}
                    </span>
                  )}
                  {device.maintenance_mode && (
                    <span className="text-xs font-semibold text-[hsl(var(--warn-fg))]">
                      {t("overview.maintenance")}
                    </span>
                  )}
                  {remainingPaper !== null && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {t("overview.sheetsApprox", { count: remainingPaper })}
                    </span>
                  )}
                  <span
                    className={`text-xs font-semibold ${
                      online
                        ? "text-[hsl(var(--ok-fg))]"
                        : "text-muted-foreground"
                    }`}
                  >
                    {online ? t("overview.online") : t("overview.offline")}
                  </span>
                </div>
              </HigSettingsRow>
            );
          })
        )}
      </HigSettingsSection>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <HigSettingsSection
          title={t("overview.activeVouchers")}
          action={
            <Link
              href="/dashboard/settings/vouchers"
              className="inline-flex min-h-8 items-center rounded-md px-2 -mx-2 text-xs font-semibold text-primary hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t("overview.manage")}
            </Link>
          }
          footer={t("overview.voucherFooter", {
            active: activeVouchers.length,
            uses: totalVoucherUses,
          })}
        >
          {activeVouchers.length === 0 ? (
            <HigSettingsRow
              icon={<TicketPercent className="h-4 w-4 text-muted-foreground" />}
              label={t("overview.noVoucher")}
              description={t("overview.noVoucherDesc")}
            >
              <Button asChild size="sm" variant="outline">
                <Link href="/dashboard/settings/vouchers">
                  {t("overview.createVoucher")}
                </Link>
              </Button>
            </HigSettingsRow>
          ) : (
            activeVouchers.slice(0, 3).map((voucher) => (
              <HigSettingsRow
                key={voucher.id}
                icon={<TicketPercent className="h-4 w-4 text-primary" />}
                label={
                  <span className="font-mono text-xs font-bold">
                    {voucher.code}
                  </span>
                }
                description={
                  voucher.discount_type === "free"
                    ? t("overview.free")
                    : t("overview.discount", {
                        value: formatVoucherDiscount(voucher, t),
                      })
                }
              >
                <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                  {t("overview.used", {
                    used: voucher.used_count,
                    max: voucher.max_uses,
                  })}
                </span>
              </HigSettingsRow>
            ))
          )}
        </HigSettingsSection>

        <HigSettingsSection
          title={t("overview.recentCommands")}
          action={
            <Link
              href="/dashboard/logs"
              className="inline-flex min-h-8 items-center rounded-md px-2 -mx-2 text-xs font-semibold text-primary hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t("overview.openLogs")}
            </Link>
          }
        >
          {recentCmds.length === 0 ? (
            <HigSettingsRow
              icon={<Terminal className="h-4 w-4 text-muted-foreground" />}
              label={t("overview.noCommands")}
              description={t("overview.noCommandsDesc")}
            />
          ) : (
            recentCmds.map((cmd) => {
              const statusInfo = formatCommandStatus(cmd.status, t);
              const devName = deviceNameById.get(cmd.device_id) ?? t("overview.kioskFallback");
              return (
                <HigSettingsRow
                  key={cmd.id}
                  icon={<Terminal className="h-4 w-4 text-muted-foreground" />}
                  label={formatCommandType(cmd.command_type, t)}
                  description={`${devName} · ${formatWibShort(cmd.created_at, locale)}`}
                >
                  <span
                    className={`text-xs font-semibold ${statusInfo.className}`}
                  >
                    {statusInfo.label}
                  </span>
                </HigSettingsRow>
              );
            })
          )}
        </HigSettingsSection>
      </div>
    </HigSettingsPane>
  );
}
