"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Eye,
  Loader2,
  MonitorSmartphone,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { isDeviceOnline } from "@/lib/utils";
import type { DeviceBrandingOptions, KioskDevice } from "@/types/database";
import { useT } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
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
import {
  HigSettingsRow,
  HigSettingsSection,
  HigSwitch,
} from "@/components/ui/hig-settings";

const DEFAULT_WELCOME_OPTIONS: Pick<
  DeviceBrandingOptions,
  | "welcomeEnabled"
  | "welcomeTitle"
  | "welcomeSubtitle"
  | "welcomeButtonText"
  | "welcomeLogoUrl"
  | "welcomeBackgroundType"
  | "welcomeBackgroundColor"
  | "welcomeBackgroundImage"
  | "welcomeAccentColor"
  | "welcomeTextColor"
  | "welcomeOverlayOpacity"
> = {
  welcomeEnabled: true,
  welcomeTitle: "Welcome to iBooth",
  welcomeSubtitle: "Tap anywhere to start your photo session",
  welcomeButtonText: "Start Photo Session",
  welcomeLogoUrl: "",
  welcomeBackgroundType: "image",
  welcomeBackgroundColor: "#0f172a",
  welcomeBackgroundImage: "/mainsite_bg.jpg",
  welcomeAccentColor: "#6d28d9",
  welcomeTextColor: "#ffffff",
  welcomeOverlayOpacity: 0.45,
};

const DEFAULT_MAIN_UI_OPTIONS: Pick<
  DeviceBrandingOptions,
  "mainUiBrandName" | "mainUiTheme" | "mainUiLogoUrl" | "mainUiAccentColor"
> = {
  mainUiBrandName: "",
  mainUiTheme: "inherit",
  mainUiLogoUrl: "",
  mainUiAccentColor: "#6d28d9",
};

const DEFAULT_BRANDING_OPTIONS: DeviceBrandingOptions = {
  ...DEFAULT_WELCOME_OPTIONS,
  ...DEFAULT_MAIN_UI_OPTIONS,
};

function withSharedAccent(options: DeviceBrandingOptions): DeviceBrandingOptions {
  const accent =
    options.welcomeAccentColor || options.mainUiAccentColor || "#6d28d9";
  return {
    ...options,
    welcomeAccentColor: accent,
    mainUiAccentColor: accent,
  };
}

function mergeBrandingOptions(device?: KioskDevice | null): DeviceBrandingOptions {
  return withSharedAccent({
    ...DEFAULT_BRANDING_OPTIONS,
    ...(device?.hardware_config?.brandingOptions ?? {}),
  });
}

function sameBrandingOptions(
  left: DeviceBrandingOptions,
  right: DeviceBrandingOptions
): boolean {
  return (Object.keys(DEFAULT_BRANDING_OPTIONS) as Array<keyof DeviceBrandingOptions>).every(
    (key) => {
      if (key === "welcomeOverlayOpacity") {
        return Number(left[key]) === Number(right[key]);
      }
      if (
        key === "welcomeBackgroundColor" ||
        key === "welcomeAccentColor" ||
        key === "welcomeTextColor" ||
        key === "mainUiAccentColor"
      ) {
        return String(left[key] ?? "").toLowerCase() === String(right[key] ?? "").toLowerCase();
      }
      return left[key] === right[key];
    }
  );
}

async function compressImageFile(
  file: File,
  {
    maxDim,
    mimeType,
    quality,
  }: { maxDim: number; mimeType: string; quality: number },
  t: (key: string, vars?: Record<string, string | number>) => string
): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(t("kioskBranding.readImageFailed")));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(t("kioskBranding.unsupportedImage")));
    el.src = dataUrl;
  });

  const w = img.naturalWidth || 1;
  const h = img.naturalHeight || 1;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, targetW, targetH);

  return canvas.toDataURL(mimeType, quality);
}

export function KioskBrandingManager({
  tenantId,
  initialDevices,
}: {
  tenantId: string;
  initialDevices: KioskDevice[];
}) {
  const t = useT();
  const [devices, setDevices] = useState<KioskDevice[]>(initialDevices);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(() => {
    const firstOnline = initialDevices.find((d) =>
      isDeviceOnline(d.last_seen_at)
    );
    return firstOnline?.id ?? initialDevices[0]?.id ?? "";
  });
  const [draft, setDraft] = useState<DeviceBrandingOptions>(() => {
    const initial =
      initialDevices.find((d) => isDeviceOnline(d.last_seen_at)) ??
      initialDevices[0] ??
      null;
    return mergeBrandingOptions(initial);
  });
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const pendingSaveRef = useRef<DeviceBrandingOptions | null>(null);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) ?? devices[0] ?? null,
    [devices, selectedDeviceId]
  );

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel(`kiosk_branding_devices:${tenantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "kiosk_devices",
          filter: `tenant_id=eq.${tenantId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const added = payload.new as KioskDevice;
            setDevices((prev) =>
              prev.some((d) => d.id === added.id) ? prev : [added, ...prev]
            );
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as KioskDevice;
            setDevices((prev) =>
              prev.map((d) => (d.id === updated.id ? updated : d))
            );
          } else if (payload.eventType === "DELETE") {
            const removed = payload.old as { id: string };
            setDevices((prev) => prev.filter((d) => d.id !== removed.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tenantId]);

  useEffect(() => {
    if (!selectedDevice || isDirty) return;
    const incoming = mergeBrandingOptions(selectedDevice);
    // After save, ignore the previous kiosk snapshot until the device reports the saved branding
    if (pendingSaveRef.current) {
      if (!sameBrandingOptions(incoming, pendingSaveRef.current)) return;
      pendingSaveRef.current = null;
    }
    setDraft(incoming);
  }, [selectedDevice, isDirty]);

  function handleSelectDevice(nextId: string) {
    pendingSaveRef.current = null;
    setSelectedDeviceId(nextId);
    const nextDev = devices.find((d) => d.id === nextId) ?? null;
    setDraft(mergeBrandingOptions(nextDev));
    setIsDirty(false);
  }

  function updateField<K extends keyof DeviceBrandingOptions>(
    key: K,
    value: DeviceBrandingOptions[K]
  ) {
    setDraft((prev) =>
      key === "welcomeAccentColor" || key === "mainUiAccentColor"
        ? {
            ...prev,
            welcomeAccentColor: String(value),
            mainUiAccentColor: String(value),
          }
        : { ...prev, [key]: value }
    );
    setIsDirty(true);
  }

  async function handleImageUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    field: "welcomeLogoUrl" | "welcomeBackgroundImage" | "mainUiLogoUrl"
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const isBg = field === "welcomeBackgroundImage";
      const compressed = await compressImageFile(
        file,
        {
          maxDim: isBg ? 1280 : 400,
          mimeType: isBg ? "image/jpeg" : "image/png",
          quality: isBg ? 0.78 : 0.9,
        },
        t
      );
      if (compressed.length > 340_000) {
        showToast(t("kioskBranding.imageTooLarge"), "error");
        return;
      }
      updateField(field, compressed);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("kioskBranding.processImageFailed"),
        "error"
      );
    }
  }

  async function pushBranding(
    targetDevices: KioskDevice[],
    payload: DeviceBrandingOptions,
    successMsg: string
  ) {
    if (targetDevices.length === 0) return false;
    const results = await Promise.allSettled(
      targetDevices.map(async (dev) => {
        const res = await fetch(`/api/devices/${dev.id}/command`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commandType: "update_hardware_settings",
            payload: { brandingOptions: payload },
          }),
        });
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          throw new Error(
            json.error || t("kioskShared.sendFailedTo", { device: dev.device_name })
          );
        }
      })
    );

    const failed = results.filter((r) => r.status === "rejected");
    if (failed.length === targetDevices.length) {
      const firstErr = failed[0] as PromiseRejectedResult;
      showToast(
        firstErr.reason instanceof Error
          ? firstErr.reason.message
          : t("kioskBranding.sendFailed"),
        "error"
      );
      return false;
    }

    if (failed.length > 0) {
      showToast(
        t("kioskShared.partialUpdate", {
          success: targetDevices.length - failed.length,
          failed: failed.length,
        }),
        "warning"
      );
      return true;
    }

    showToast(successMsg, "success");
    return true;
  }

  async function handleSaveToSelected() {
    if (!selectedDevice) return;
    setIsSaving(true);
    try {
      const payload = withSharedAccent(draft);
      const ok = await pushBranding(
        [selectedDevice],
        payload,
        t("kioskBranding.sentToDevice", { device: selectedDevice.device_name })
      );
      if (ok) {
        pendingSaveRef.current = payload;
        setIsDirty(false);
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleApplyToAllOnline() {
    const onlineDevices = devices.filter((d) => isDeviceOnline(d.last_seen_at));
    if (onlineDevices.length === 0) {
      showToast(t("kioskShared.noOnlineDevices"), "warning");
      return;
    }
    setIsSaving(true);
    try {
      const payload = withSharedAccent(draft);
      const ok = await pushBranding(
        onlineDevices,
        payload,
        t("kioskBranding.sentToOnline", { count: onlineDevices.length })
      );
      if (ok) {
        pendingSaveRef.current = payload;
        setIsDirty(false);
      }
    } finally {
      setIsSaving(false);
    }
  }

  if (devices.length === 0) {
    return (
      <div className="rounded-[16px] border border-border bg-card p-8 text-center">
        <MonitorSmartphone className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
        <p className="text-base font-bold text-foreground">
          {t("kioskShared.noDevicesTitle")}
        </p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          {t("kioskBranding.emptyDesc")}
        </p>
        <div className="mt-4">
          <Button asChild>
            <Link href="/dashboard/devices">{t("kioskShared.openDevices")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const onlineSelected = selectedDevice
    ? isDeviceOnline(selectedDevice.last_seen_at)
    : false;
  const hasBrandingSnapshot = Boolean(
    selectedDevice?.hardware_config?.brandingOptions
  );
  const overlayPercent = Math.round(
    Math.min(1, Math.max(0, Number(draft.welcomeOverlayOpacity ?? 0.45))) * 100
  );

  return (
    <div className="flex flex-col gap-6 pb-10">
      {/* Device Target Bar */}
      <div className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.04em] text-muted-foreground">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                onlineSelected
                  ? "bg-[hsl(var(--ok-fg))]"
                  : "bg-muted-foreground/40"
              }`}
            />
            {t("kioskShared.targetDevice")}
          </div>
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <select
              value={selectedDevice?.id ?? ""}
              onChange={(e) => handleSelectDevice(e.target.value)}
              className="h-10 w-full cursor-pointer appearance-none rounded-[10px] border border-input bg-background pl-3 pr-9 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {devices.map((d) => {
                const online = isDeviceOnline(d.last_seen_at);
                return (
                  <option key={d.id} value={d.id}>
                    {t("kioskShared.deviceOption", {
                      name: d.device_name,
                      status: online
                        ? t("kioskShared.online")
                        : t("kioskShared.offline"),
                    })}
                  </option>
                );
              })}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
          </div>
          {!hasBrandingSnapshot && (
            <span className="text-xs text-muted-foreground">
              {t("kioskBranding.waitingHeartbeat")}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {devices.length > 1 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={handleApplyToAllOnline}
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t("kioskShared.sending")}
                </>
              ) : (
                t("kioskShared.applyAllOnline")
              )}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            disabled={isSaving || !selectedDevice}
            onClick={handleSaveToSelected}
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : isDirty ? (
              <Save className="h-4 w-4" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            {isSaving ? t("kioskShared.sending") : t("kioskShared.applyToKiosk")}
          </Button>
        </div>
      </div>

      {/* 1. LAYAR SAMBUTAN KIOSK */}
      <HigSettingsSection
        title={t("kioskBranding.welcomeTitle")}
        action={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setDraft((prev) =>
                  withSharedAccent({
                    ...prev,
                    ...DEFAULT_WELCOME_OPTIONS,
                  })
                );
                setIsDirty(true);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t("kioskShared.resetDefault")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPreviewOpen(true)}
            >
              <Eye className="h-3.5 w-3.5" />
              {t("kioskBranding.preview")}
            </Button>
          </div>
        }
        footer={t("kioskBranding.welcomeFooter")}
      >
        <HigSettingsRow
          htmlFor="branding-welcome-enabled"
          label={t("kioskBranding.enableWelcome")}
        >
          <HigSwitch
            id="branding-welcome-enabled"
            checked={draft.welcomeEnabled}
            onChange={(checked) => updateField("welcomeEnabled", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow htmlFor="branding-welcome-title" label={t("kioskBranding.titleLabel")}>
          <div className="w-full sm:w-64">
            <Input
              id="branding-welcome-title"
              type="text"
              value={draft.welcomeTitle}
              onChange={(e) => updateField("welcomeTitle", e.target.value)}
              placeholder="Welcome to iBooth"
            />
          </div>
        </HigSettingsRow>

        <HigSettingsRow htmlFor="branding-welcome-subtitle" label={t("kioskBranding.subtitleLabel")}>
          <div className="w-full sm:w-64">
            <Input
              id="branding-welcome-subtitle"
              type="text"
              value={draft.welcomeSubtitle}
              onChange={(e) => updateField("welcomeSubtitle", e.target.value)}
              placeholder="Tap anywhere to start your photo session"
            />
          </div>
        </HigSettingsRow>

        <HigSettingsRow htmlFor="branding-welcome-btn" label={t("kioskBranding.buttonTextLabel")}>
          <div className="w-full sm:w-64">
            <Input
              id="branding-welcome-btn"
              type="text"
              value={draft.welcomeButtonText}
              onChange={(e) =>
                updateField("welcomeButtonText", e.target.value)
              }
              placeholder="Start Photo Session"
            />
          </div>
        </HigSettingsRow>

        <HigSettingsRow label={t("kioskBranding.customLogo")}>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-input bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary">
              <Upload className="h-3.5 w-3.5" />
              {t("kioskBranding.uploadLogo")}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(e, "welcomeLogoUrl")}
              />
            </label>
            {draft.welcomeLogoUrl && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={draft.welcomeLogoUrl}
                  alt={t("kioskBranding.welcomeLogoAlt")}
                  className="h-9 w-auto max-w-[80px] rounded-[8px] border border-border bg-background object-contain p-0.5"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updateField("welcomeLogoUrl", "")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("kioskShared.remove")}
                </Button>
              </>
            )}
          </div>
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="branding-welcome-bg-type"
          label={t("kioskBranding.bgType")}
        >
          <div className="relative w-full sm:w-64">
            <select
              id="branding-welcome-bg-type"
              value={draft.welcomeBackgroundType}
              onChange={(e) =>
                updateField(
                  "welcomeBackgroundType",
                  e.target.value === "color" ? "color" : "image"
                )
              }
              className="h-10 w-full cursor-pointer appearance-none rounded-[10px] border border-input bg-background pl-3 pr-9 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="color">{t("kioskBranding.bgSolid")}</option>
              <option value="image">{t("kioskBranding.bgImage")}</option>
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
          </div>
        </HigSettingsRow>

        <HigSettingsRow htmlFor="branding-welcome-bg-color" label={t("kioskBranding.bgColor")}>
          <div className="flex w-full items-center gap-2 sm:w-64">
            <input
              id="branding-welcome-bg-color"
              type="color"
              value={draft.welcomeBackgroundColor}
              onChange={(e) =>
                updateField("welcomeBackgroundColor", e.target.value)
              }
              className="h-10 w-12 shrink-0 cursor-pointer rounded-[10px] border border-input bg-background p-1"
            />
            <Input
              type="text"
              value={draft.welcomeBackgroundColor}
              onChange={(e) =>
                updateField("welcomeBackgroundColor", e.target.value)
              }
            />
          </div>
        </HigSettingsRow>

        <HigSettingsRow htmlFor="branding-welcome-accent" label={t("kioskBranding.accentColor")}>
          <div className="flex w-full items-center gap-2 sm:w-64">
            <input
              id="branding-welcome-accent"
              type="color"
              value={draft.welcomeAccentColor}
              onChange={(e) =>
                updateField("welcomeAccentColor", e.target.value)
              }
              className="h-10 w-12 shrink-0 cursor-pointer rounded-[10px] border border-input bg-background p-1"
            />
            <Input
              type="text"
              value={draft.welcomeAccentColor}
              onChange={(e) =>
                updateField("welcomeAccentColor", e.target.value)
              }
            />
          </div>
        </HigSettingsRow>

        <HigSettingsRow htmlFor="branding-welcome-text" label={t("kioskBranding.textColor")}>
          <div className="flex w-full items-center gap-2 sm:w-64">
            <input
              id="branding-welcome-text"
              type="color"
              value={draft.welcomeTextColor}
              onChange={(e) => updateField("welcomeTextColor", e.target.value)}
              className="h-10 w-12 shrink-0 cursor-pointer rounded-[10px] border border-input bg-background p-1"
            />
            <Input
              type="text"
              value={draft.welcomeTextColor}
              onChange={(e) => updateField("welcomeTextColor", e.target.value)}
            />
          </div>
        </HigSettingsRow>

        {draft.welcomeBackgroundType === "image" && (
          <>
            <HigSettingsRow label={t("kioskBranding.bgImageLabel")}>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-input bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary">
                  <Upload className="h-3.5 w-3.5" />
                  {t("kioskBranding.uploadImage")}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageUpload(e, "welcomeBackgroundImage")
                    }
                  />
                </label>
                {draft.welcomeBackgroundImage && (
                  <>
                    {draft.welcomeBackgroundImage.startsWith("data:") ||
                    draft.welcomeBackgroundImage.startsWith("http") ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={draft.welcomeBackgroundImage}
                        alt={t("kioskBranding.bgImageAlt")}
                        className="h-9 w-14 rounded-[8px] border border-border object-cover"
                      />
                    ) : (
                      <span className="rounded-[8px] border border-border bg-secondary px-2 py-1 text-[11px] font-mono text-muted-foreground">
                        {draft.welcomeBackgroundImage}
                      </span>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => updateField("welcomeBackgroundImage", "")}
                    >
                      {t("kioskShared.remove")}
                    </Button>
                  </>
                )}
              </div>
            </HigSettingsRow>

            <HigSettingsRow
              htmlFor="branding-welcome-overlay"
              label={t("kioskBranding.overlayDarkness", { percent: overlayPercent })}
            >
              <div className="w-full sm:w-64">
                <input
                  id="branding-welcome-overlay"
                  type="range"
                  min={0}
                  max={100}
                  value={overlayPercent}
                  onChange={(e) =>
                    updateField(
                      "welcomeOverlayOpacity",
                      Math.round(Number(e.target.value)) / 100
                    )
                  }
                  className="w-full accent-primary"
                />
              </div>
            </HigSettingsRow>
          </>
        )}
      </HigSettingsSection>

      {/* 2. BRANDING UI UTAMA KIOSK */}
      <HigSettingsSection
        title={t("kioskBranding.mainUiTitle")}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
              onClick={() => {
                setDraft((prev) => ({
                  ...prev,
                  mainUiBrandName: DEFAULT_MAIN_UI_OPTIONS.mainUiBrandName,
                  mainUiTheme: DEFAULT_MAIN_UI_OPTIONS.mainUiTheme,
                  mainUiLogoUrl: DEFAULT_MAIN_UI_OPTIONS.mainUiLogoUrl,
                }));
                setIsDirty(true);
              }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t("kioskShared.resetDefault")}
          </Button>
        }
        footer={t("kioskBranding.mainUiFooter")}
      >
        <HigSettingsRow
          htmlFor="branding-main-name"
          label={t("kioskBranding.brandName")}
        >
          <div className="w-full sm:w-64">
            <Input
              id="branding-main-name"
              type="text"
              value={draft.mainUiBrandName}
              onChange={(e) => updateField("mainUiBrandName", e.target.value)}
              placeholder={t("kioskBranding.brandNamePlaceholder")}
            />
          </div>
        </HigSettingsRow>

        <HigSettingsRow htmlFor="branding-main-theme" label={t("kioskBranding.themeLabel")}>
          <div className="relative w-full sm:w-64">
            <select
              id="branding-main-theme"
              value={draft.mainUiTheme}
              onChange={(e) => {
                const v = e.target.value;
                updateField(
                  "mainUiTheme",
                  v === "light" || v === "dark" ? v : "inherit"
                );
              }}
              className="h-10 w-full cursor-pointer appearance-none rounded-[10px] border border-input bg-background pl-3 pr-9 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="inherit">{t("kioskBranding.themeInherit")}</option>
              <option value="light">{t("kioskBranding.themeLight")}</option>
              <option value="dark">{t("kioskBranding.themeDark")}</option>
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
          </div>
        </HigSettingsRow>

        <HigSettingsRow label={t("kioskBranding.headerLogo")}>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-input bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary">
              <Upload className="h-3.5 w-3.5" />
              {t("kioskBranding.uploadLogo")}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(e, "mainUiLogoUrl")}
              />
            </label>
            {draft.mainUiLogoUrl && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={draft.mainUiLogoUrl}
                  alt={t("kioskBranding.headerLogoAlt")}
                  className="h-9 w-auto max-w-[80px] rounded-[8px] border border-border bg-background object-contain p-0.5"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updateField("mainUiLogoUrl", "")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("kioskShared.remove")}
                </Button>
              </>
            )}
          </div>
        </HigSettingsRow>

      </HigSettingsSection>

      {/* Bottom Save Bar */}
      {isDirty && (
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-primary/30 bg-card/95 px-4 py-3 shadow-lg backdrop-blur">
          <p className="text-sm font-semibold text-foreground">
            {t("kioskBranding.unsavedBefore")}{" "}
            <span className="text-primary">{selectedDevice?.device_name}</span>
            {t("kioskBranding.unsavedAfter")}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => {
                pendingSaveRef.current = null;
                setDraft(mergeBrandingOptions(selectedDevice));
                setIsDirty(false);
              }}
            >
              {t("kioskShared.discardChanges")}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSaving}
              onClick={handleSaveToSelected}
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isSaving ? t("kioskShared.sending") : t("kioskShared.applyToKiosk")}
            </Button>
          </div>
        </div>
      )}

      {/* Welcome Screen Preview Modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>{t("kioskBranding.previewTitle")}</DialogTitle>
            <DialogDescription>
              {t("kioskBranding.previewDesc")}
            </DialogDescription>
          </DialogHeader>

          <div
            className="relative flex min-h-[300px] flex-col items-center justify-center overflow-hidden rounded-[14px] border border-border p-8 text-center"
            style={{
              backgroundColor: draft.welcomeBackgroundColor || "#0f172a",
              color: draft.welcomeTextColor || "#ffffff",
              backgroundImage:
                draft.welcomeBackgroundType === "image" &&
                draft.welcomeBackgroundImage &&
                (draft.welcomeBackgroundImage.startsWith("data:") ||
                  draft.welcomeBackgroundImage.startsWith("http"))
                  ? `url(${draft.welcomeBackgroundImage})`
                  : undefined,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            {draft.welcomeBackgroundType === "image" && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundColor: `rgba(0, 0, 0, ${Math.min(
                    1,
                    Math.max(0, Number(draft.welcomeOverlayOpacity ?? 0.45))
                  )})`,
                }}
              />
            )}
            <div className="relative z-10 flex max-w-sm flex-col items-center gap-3">
              {draft.welcomeLogoUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={draft.welcomeLogoUrl}
                  alt={t("kioskBranding.welcomeLogoPreviewAlt")}
                  className="mb-1 max-h-14 w-auto object-contain"
                />
              )}
              <h3 className="text-2xl font-extrabold tracking-tight">
                {draft.welcomeTitle || "Welcome to iBooth"}
              </h3>
              <p className="text-sm opacity-85">
                {draft.welcomeSubtitle ||
                  "Tap anywhere to start your photo session"}
              </p>
              <span
                className="mt-2 inline-flex items-center rounded-full px-5 py-2.5 text-sm font-bold text-white shadow"
                style={{
                  backgroundColor: draft.welcomeAccentColor || "#6d28d9",
                }}
              >
                {draft.welcomeButtonText || "Start Photo Session"}
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" onClick={() => setPreviewOpen(false)}>
              {t("kioskShared.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
