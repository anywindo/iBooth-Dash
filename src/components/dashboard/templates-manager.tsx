"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronDown,
  Cloud,
  Copy,
  Globe,
  HardDrive,
  LayoutTemplate,
  MonitorSmartphone,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { CANVAS_PRESETS, getCanvasPreset } from "@/lib/templates";
import { isDeviceOnline } from "@/lib/utils";
import type {
  CloudTemplate,
  KioskDevice,
  TemplateSlot,
  TemplateSyncMode,
  TenantTemplate,
} from "@/types/database";
import { useT } from "@/components/i18n-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { showToast } from "@/components/ui/toast";

type TabMode = "local" | "cloud";

function TemplateCardPreview({
  width,
  height,
  backgroundColor,
  frameImageUrl,
  slots,
}: {
  width: number;
  height: number;
  backgroundColor?: string;
  frameImageUrl: string | null;
  slots: TemplateSlot[];
}) {
  const t = useT();
  const safeW = Math.max(100, width || 602);
  const safeH = Math.max(100, height || 1795);

  return (
    <div className="relative flex h-48 w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-secondary/70 p-3">
      <div
        className="relative max-h-full max-w-full overflow-hidden rounded shadow-sm"
        style={{
          aspectRatio: `${safeW} / ${safeH}`,
          height: safeH >= safeW ? "100%" : "auto",
          width: safeW > safeH ? "100%" : "auto",
          backgroundColor: backgroundColor || "#ffffff",
        }}
      >
        {slots.map((slot, idx) => (
          <div
            key={slot.id || idx}
            className="absolute border border-primary/50 bg-primary/15"
            style={{
              left: `${(slot.x / safeW) * 100}%`,
              top: `${(slot.y / safeH) * 100}%`,
              width: `${(slot.width / safeW) * 100}%`,
              height: `${(slot.height / safeH) * 100}%`,
              borderRadius: slot.radius ? `${Math.min(12, slot.radius / 4)}px` : undefined,
            }}
          />
        ))}
        {frameImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={frameImageUrl}
            alt={t("templates.framePreviewAlt")}
            className="relative z-10 h-full w-full object-contain"
          />
        )}
      </div>
    </div>
  );
}

export function TemplatesManager({
  initialTab = "local",
  initialLocalTemplates,
  initialCloudTemplates,
  devices,
  cloudinaryConfigured,
}: {
  initialTab?: TabMode;
  initialLocalTemplates: TenantTemplate[];
  initialCloudTemplates: CloudTemplate[];
  devices: KioskDevice[];
  cloudinaryConfigured: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [tab, setTab] = useState<TabMode>(initialTab);
  const [localTemplates, setLocalTemplates] = useState<TenantTemplate[]>(
    initialLocalTemplates
  );
  const [cloudTemplates, setCloudTemplates] = useState<CloudTemplate[]>(
    initialCloudTemplates
  );
  const [search, setSearch] = useState("");
  const [presetFilter, setPresetFilter] = useState("all");
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingDeviceId, setSyncingDeviceId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const refreshTimersRef = useRef<number[]>([]);

  useEffect(() => {
    setLocalTemplates(initialLocalTemplates);
  }, [initialLocalTemplates]);

  useEffect(() => {
    return () => {
      for (const timerId of refreshTimersRef.current) {
        window.clearTimeout(timerId);
      }
      refreshTimersRef.current = [];
    };
  }, []);

  // Sync Target modal state
  const [targetModalTpl, setTargetModalTpl] = useState<TenantTemplate | null>(
    null
  );
  const [targetIsActive, setTargetIsActive] = useState(true);
  const [targetSyncMode, setTargetSyncMode] = useState<TemplateSyncMode>("all");
  const [targetDeviceIds, setTargetDeviceIds] = useState<string[]>([]);
  const [savingTarget, setSavingTarget] = useState(false);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<{
    scope: TabMode;
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredLocal = useMemo(() => {
    const q = search.trim().toLowerCase();
    return localTemplates.filter((tpl) => {
      if (presetFilter !== "all" && tpl.preset_id !== presetFilter) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.theme.toLowerCase().includes(q) ||
        tpl.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [localTemplates, search, presetFilter]);

  const filteredCloud = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cloudTemplates.filter((tpl) => {
      if (presetFilter !== "all" && tpl.preset_id !== presetFilter) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        (tpl.theme || "").toLowerCase().includes(q) ||
        (tpl.tags || []).some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [cloudTemplates, search, presetFilter]);

  async function handleSyncDevices(deviceIds?: string[]) {
    if (deviceIds && deviceIds.length === 1) {
      setSyncingDeviceId(deviceIds[0]);
    } else {
      setSyncingAll(true);
    }

    try {
      const res = await fetch("/api/tenant/templates/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(deviceIds ? { deviceIds } : {}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        syncedDevices?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || t("templates.syncFailed"));
      }
      showToast(
        t("templates.syncSent", { count: data.syncedDevices ?? 0 }),
        "success"
      );
      router.refresh();

      for (const timerId of refreshTimersRef.current) {
        window.clearTimeout(timerId);
      }
      refreshTimersRef.current = [2500, 6000].map((delayMs) =>
        window.setTimeout(async () => {
          try {
            const tplRes = await fetch("/api/tenant/templates", {
              cache: "no-store",
            });
            if (tplRes.ok) {
              const tplData = (await tplRes.json().catch(() => ({}))) as {
                templates?: TenantTemplate[];
              };
              if (Array.isArray(tplData.templates)) {
                setLocalTemplates(tplData.templates);
              }
            }
          } catch {
            // ignore background refresh error
          } finally {
            router.refresh();
          }
        }, delayMs)
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("templates.syncError"),
        "error"
      );
    } finally {
      setSyncingAll(false);
      setSyncingDeviceId(null);
    }
  }

  function openTargetModal(tpl: TenantTemplate) {
    setTargetModalTpl(tpl);
    setTargetIsActive(tpl.is_active);
    setTargetSyncMode(tpl.sync_mode);
    setTargetDeviceIds(tpl.target_device_ids || []);
  }

  async function handleSaveTarget() {
    if (!targetModalTpl) return;
    setSavingTarget(true);
    try {
      const res = await fetch(
        `/api/tenant/templates/${encodeURIComponent(targetModalTpl.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            is_active: targetIsActive,
            sync_mode: targetSyncMode,
            target_device_ids: targetDeviceIds,
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        template?: TenantTemplate;
        error?: string;
      };
      if (!res.ok || !data.template) {
        throw new Error(data.error || t("templates.saveTargetFailed"));
      }
      setLocalTemplates((prev) =>
        prev.map((item) => (item.id === data.template!.id ? data.template! : item))
      );
      setTargetModalTpl(null);
      showToast(t("templates.targetUpdated"), "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("templates.saveSettingsFailed"),
        "error"
      );
    } finally {
      setSavingTarget(false);
    }
  }

  async function handleDuplicateLocal(tpl: TenantTemplate) {
    setBusyId(tpl.id);
    try {
      const res = await fetch("/api/tenant/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${tpl.name} (${t("templates.copySuffix")})`,
          description: tpl.description,
          preset_id: tpl.preset_id,
          dpi: tpl.dpi,
          width: tpl.width,
          height: tpl.height,
          bleed: tpl.bleed,
          background_color: tpl.background_color,
          slots: tpl.slots,
          layers: tpl.layers,
          frame_image_url: tpl.frame_image_url,
          tags: tpl.tags,
          theme: tpl.theme,
          color_style: tpl.color_style,
          is_active: tpl.is_active,
          sync_mode: tpl.sync_mode,
          target_device_ids: tpl.target_device_ids,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        template?: TenantTemplate;
        error?: string;
      };
      if (!res.ok || !data.template) {
        throw new Error(data.error || t("templates.duplicateFailed"));
      }
      setLocalTemplates((prev) => [data.template!, ...prev]);
      showToast(t("templates.duplicateSuccess"), "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("templates.duplicateFailed"),
        "error"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handlePublishToCloud(tpl: TenantTemplate) {
    setBusyId(tpl.id);
    try {
      const res = await fetch(
        `/api/tenant/templates/${encodeURIComponent(tpl.id)}/publish`,
        { method: "POST" }
      );
      const data = (await res.json().catch(() => ({}))) as {
        template?: CloudTemplate;
        error?: string;
      };
      if (!res.ok || !data.template) {
        throw new Error(data.error || t("templates.publishFailed"));
      }
      setCloudTemplates((prev) => [data.template!, ...prev]);
      showToast(t("templates.publishSuccess"), "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("templates.publishFailed"),
        "error"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleCopyToLocal(tpl: CloudTemplate) {
    setBusyId(tpl.id);
    try {
      const res = await fetch(
        `/api/cloud-templates/${encodeURIComponent(tpl.id)}/copy-local`,
        { method: "POST" }
      );
      const data = (await res.json().catch(() => ({}))) as {
        template?: TenantTemplate;
        error?: string;
      };
      if (!res.ok || !data.template) {
        throw new Error(data.error || t("templates.copyLocalFailed"));
      }
      setLocalTemplates((prev) => [data.template!, ...prev]);
      setTab("local");
      showToast(t("templates.copyLocalSuccess"), "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("templates.copyLocalFailed"),
        "error"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const endpoint =
        deleteTarget.scope === "local"
          ? `/api/tenant/templates/${encodeURIComponent(deleteTarget.id)}`
          : `/api/cloud-templates/${encodeURIComponent(deleteTarget.id)}`;
      const res = await fetch(endpoint, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || t("templates.deleteFailed"));
      }
      if (deleteTarget.scope === "local") {
        setLocalTemplates((prev) => prev.filter((tpl) => tpl.id !== deleteTarget.id));
      } else {
        setCloudTemplates((prev) => prev.filter((tpl) => tpl.id !== deleteTarget.id));
      }
      setDeleteTarget(null);
      showToast(t("templates.deleteSuccess"), "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("templates.deleteFailed"),
        "error"
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {!cloudinaryConfigured && (
        <div className="alert alert-warn">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {t("templates.cloudinaryBefore")}{" "}
            <code>CLOUDINARY_CLOUD_NAME</code> {t("templates.cloudinaryAnd")}{" "}
            <code>CLOUDINARY_UPLOAD_PRESET</code>{" "}
            {t("templates.cloudinaryMid")}{" "}
            <code>.env.local</code>
            {t("templates.cloudinaryAfter")}{" "}
            <code>ibooth_revamp</code>
            {t("templates.cloudinaryEnd")}
          </span>
        </div>
      )}

      <Card>
        <CardContent className="flex flex-col gap-3.5 p-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("templates.searchPlaceholder")}
                className="pl-9"
              />
            </div>

            <div className="relative sm:w-56">
              <select
                aria-label={t("templates.filterAria")}
                value={presetFilter}
                onChange={(e) => setPresetFilter(e.target.value)}
                className="h-10 w-full cursor-pointer appearance-none rounded-[10px] border border-input bg-background pl-3 pr-9 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">{t("templates.allSizes")}</option>
                {CANVAS_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {t(p.nameKey)}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTab("local")}
                className={`touch-filter-pill ${tab === "local" ? "is-active" : ""}`}
              >
                {t("templates.tabLocal", { count: localTemplates.length })}
              </button>
              <button
                type="button"
                onClick={() => setTab("cloud")}
                className={`touch-filter-pill ${tab === "cloud" ? "is-active" : ""}`}
              >
                {t("templates.tabCloud", { count: cloudTemplates.length })}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {tab === "local" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={syncingAll || devices.length === 0}
                  onClick={() => void handleSyncDevices()}
                  className="h-10 shrink-0 rounded-[10px] px-3.5"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${syncingAll ? "animate-spin" : ""}`}
                  />
                  {syncingAll ? t("templates.syncing") : t("templates.syncBothWays")}
                </Button>
              )}
              <Button
                asChild
                size="sm"
                className="h-10 shrink-0 rounded-[10px] px-4"
              >
                <Link href={`/dashboard/templates/editor?scope=${tab}&new=1`}>
                  <Plus className="h-4 w-4" />
                  {tab === "local"
                    ? t("templates.createLocal")
                    : t("templates.createCloud")}
                </Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {tab === "local" ? (
        <div className="space-y-5">
          {/* Device Sync Status Strip */}
          <Card>
            <CardContent className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <MonitorSmartphone className="h-4 w-4 text-primary" />
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      {t("templates.syncStatus", { count: devices.length })}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("templates.syncStatusDesc")}
                    </p>
                  </div>
                </div>
              </div>

              {devices.length > 0 && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {devices.map((device) => {
                    const online = isDeviceOnline(device.last_seen_at);
                    const reportedLocal =
                      device.hardware_config?.localTemplates ?? [];
                    const managedCount = reportedLocal.filter(
                      (tpl) => tpl.managedByDash
                    ).length;

                    return (
                      <div
                        key={device.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                online ? "bg-emerald-500" : "bg-muted-foreground/40"
                              }`}
                            />
                            <span className="truncate text-xs font-bold text-foreground">
                              {device.device_name}
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            {t("templates.deviceCounts", {
                              local: reportedLocal.length,
                              managed: managedCount,
                            })}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={syncingDeviceId === device.id}
                          onClick={() => void handleSyncDevices([device.id])}
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${
                              syncingDeviceId === device.id ? "animate-spin" : ""
                            }`}
                          />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {filteredLocal.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <HardDrive className="h-10 w-10 text-muted-foreground/50" />
                <div>
                  <p className="text-base font-bold text-foreground">
                    {t("templates.emptyLocalTitle")}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("templates.emptyLocalDesc")}
                  </p>
                </div>
                <Button asChild size="sm" className="h-10 rounded-[10px] px-4">
                  <Link href="/dashboard/templates/editor?scope=local&new=1">
                    <Plus className="h-4 w-4" />
                    {t("templates.createLocal")}
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredLocal.map((tpl) => {
                const preset = getCanvasPreset(tpl.preset_id);
                const syncLabel = !tpl.is_active
                  ? t("templates.inactive")
                  : tpl.sync_mode === "all"
                    ? t("templates.allKiosks")
                    : tpl.sync_mode === "selected"
                      ? t("templates.selectedKiosks", {
                          count: tpl.target_device_ids.length,
                        })
                      : t("templates.draft");

                return (
                  <Card key={tpl.id} className="overflow-hidden">
                    <CardContent className="space-y-3 p-4">
                      <TemplateCardPreview
                        width={tpl.width}
                        height={tpl.height}
                        backgroundColor={tpl.background_color}
                        frameImageUrl={tpl.frame_image_url}
                        slots={tpl.slots || []}
                      />

                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate text-sm font-bold text-foreground">
                            {tpl.name}
                          </h3>
                          <Badge
                            variant={
                              !tpl.is_active || tpl.sync_mode === "none"
                                ? "outline"
                                : "secondary"
                            }
                          >
                            {syncLabel}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {t("templates.slotTheme", {
                            preset: t(preset.nameKey),
                            slots: tpl.slots?.length || 0,
                            theme: tpl.theme,
                          })}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Button asChild size="sm" className="flex-1">
                          <Link
                            href={`/dashboard/templates/editor?scope=local&id=${encodeURIComponent(
                              tpl.id
                            )}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            {t("templates.edit")}
                          </Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          title={t("templates.targetTitleAttr")}
                          onClick={() => openTargetModal(tpl)}
                        >
                          <Settings2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          title={t("templates.duplicateTitle")}
                          disabled={busyId === tpl.id}
                          onClick={() => void handleDuplicateLocal(tpl)}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          title={t("templates.publishTitle")}
                          disabled={busyId === tpl.id}
                          onClick={() => void handlePublishToCloud(tpl)}
                        >
                          <UploadCloud className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          title={t("templates.deleteTitle")}
                          className="text-destructive hover:text-destructive"
                          onClick={() =>
                            setDeleteTarget({
                              scope: "local",
                              id: tpl.id,
                              name: tpl.name,
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="alert alert-ok">
            <Globe className="h-4 w-4 shrink-0" />
            <span>
              {t("templates.cloudInfoBefore")}{" "}
              <strong>{t("templates.copyToLocal")}</strong>{" "}
              {t("templates.cloudInfoAfter")}
            </span>
          </div>

          {filteredCloud.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <Cloud className="h-10 w-10 text-muted-foreground/50" />
                <div>
                  <p className="text-base font-bold text-foreground">
                    {t("templates.emptyCloudTitle")}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("templates.emptyCloudDesc")}
                  </p>
                </div>
                <Button asChild size="sm" className="h-10 rounded-[10px] px-4">
                  <Link href="/dashboard/templates/editor?scope=cloud&new=1">
                    <Plus className="h-4 w-4" />
                    {t("templates.createCloud")}
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCloud.map((tpl) => {
                const preset = getCanvasPreset(tpl.preset_id);
                return (
                  <Card key={tpl.id} className="overflow-hidden">
                    <CardContent className="space-y-3 p-4">
                      <TemplateCardPreview
                        width={tpl.width}
                        height={tpl.height}
                        frameImageUrl={tpl.frame_image_url}
                        slots={tpl.slots || []}
                      />

                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate text-sm font-bold text-foreground">
                            {tpl.name}
                          </h3>
                          <Badge variant="secondary">
                            {tpl.theme || t("templates.generalTheme")}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {t("templates.slotOnly", {
                            preset: t(preset.nameKey),
                            slots: tpl.slots?.length || 0,
                          })}
                          {typeof tpl.usage_count === "number"
                            ? ` · ${t("templates.usageCount", { count: tpl.usage_count })}`
                            : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Button asChild size="sm" className="flex-1">
                          <Link
                            href={`/dashboard/templates/editor?scope=cloud&id=${encodeURIComponent(
                              tpl.id
                            )}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            {t("templates.edit")}
                          </Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === tpl.id}
                          onClick={() => void handleCopyToLocal(tpl)}
                        >
                          <LayoutTemplate className="h-3.5 w-3.5" />
                          <span>{t("templates.copyToLocal")}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          title={t("templates.deleteCloudTitle")}
                          className="text-destructive hover:text-destructive"
                          onClick={() =>
                            setDeleteTarget({
                              scope: "cloud",
                              id: tpl.id,
                              name: tpl.name,
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Kiosk Sync Target Dialog */}
      <Dialog
        open={Boolean(targetModalTpl)}
        onOpenChange={(open) => {
          if (!open) setTargetModalTpl(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("templates.targetDialogTitle")}</DialogTitle>
            <DialogDescription>
              {t("templates.targetDescBefore")}{" "}
              <strong>{targetModalTpl?.name}</strong>{" "}
              {t("templates.targetDescAfter")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={targetIsActive}
                onChange={(e) => setTargetIsActive(e.target.checked)}
              />
              <span>{t("templates.activeInCatalog")}</span>
            </label>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground">
                {t("templates.distributionMode")}
              </label>
              <div className="relative">
                <select
                  value={targetSyncMode}
                  onChange={(e) =>
                    setTargetSyncMode(e.target.value as TemplateSyncMode)
                  }
                  className="h-10 w-full cursor-pointer appearance-none rounded-[10px] border border-input bg-background pl-3 pr-9 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">{t("templates.modeAll")}</option>
                  <option value="selected">{t("templates.modeSelected")}</option>
                  <option value="none">{t("templates.modeNone")}</option>
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                />
              </div>
            </div>

            {targetSyncMode === "selected" && (
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-lg border border-border bg-secondary/40 p-3">
                {devices.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {t("templates.noDevicesRegistered")}
                  </p>
                ) : (
                  devices.map((d) => (
                    <label
                      key={d.id}
                      className="flex cursor-pointer items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={targetDeviceIds.includes(d.id)}
                        onChange={() =>
                          setTargetDeviceIds((prev) =>
                            prev.includes(d.id)
                              ? prev.filter((id) => id !== d.id)
                              : [...prev, d.id]
                          )
                        }
                      />
                      <span>{d.device_name}</span>
                    </label>
                  ))
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setTargetModalTpl(null)}
              disabled={savingTarget}
            >
              {t("kioskShared.cancel")}
            </Button>
            <Button onClick={() => void handleSaveTarget()} disabled={savingTarget}>
              {savingTarget ? t("templates.saving") : t("templates.saveTarget")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("templates.deleteDialogTitle")}</DialogTitle>
            <DialogDescription>
              {t("templates.deleteDescBefore")}{" "}
              <strong>{deleteTarget?.name}</strong>{" "}
              {deleteTarget?.scope === "local"
                ? t("templates.deleteDescLocalAfter")
                : t("templates.deleteDescCloudAfter")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              {t("kioskShared.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleConfirmDelete()}
              disabled={deleting}
            >
              {deleting ? t("templates.deleting") : t("templates.deletePermanent")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
