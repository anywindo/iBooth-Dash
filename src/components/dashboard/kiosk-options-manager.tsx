"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Home,
  Loader2,
  Maximize2,
  Minimize2,
  MonitorSmartphone,
  RotateCcw,
  Save,
} from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { isDeviceOnline } from "@/lib/utils";
import type { DeviceKioskOptions, KioskDevice } from "@/types/database";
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

const DEFAULT_KIOSK_OPTIONS: DeviceKioskOptions = {
  kioskActive: false,
  sessionDurationMinutes: 10,
  maxPrintCopies: 0,
  termsEnabled: true,
  termsTitle: "Terms & Privacy",
  customTermsMarkdown: "",
  disableLogin: true,
  disableEditing: true,
  disableLanguageSwitch: false,
  disableThemeSwitch: false,
  disableTutorial: false,
  disableCloudTemplates: false,
  disableCatalogFilters: false,
  disableTemplateSocial: false,
  allowBackToCatalog: false,
  disableCameraSelect: true,
  disableEffects: false,
  disableRetake: false,
  disableMirrorToggle: false,
  disableTimerControl: false,
  disableAutoMode: false,
  disablePrinting: false,
  disableQrShare: false,
  allowDirectDownload: false,
  disableLiveOutputs: false,
  disableBackToBooth: false,
};

type BoolOptionKey = {
  [K in keyof DeviceKioskOptions]-?: DeviceKioskOptions[K] extends boolean | undefined
    ? K
    : never;
}[keyof DeviceKioskOptions];

const RESTRICTION_RESET_VALUES: Pick<
  DeviceKioskOptions,
  | "disableLogin"
  | "disableEditing"
  | "disableLanguageSwitch"
  | "disableThemeSwitch"
  | "disableTutorial"
  | "disableCloudTemplates"
  | "disableCatalogFilters"
  | "disableTemplateSocial"
  | "allowBackToCatalog"
  | "disableCameraSelect"
  | "disableEffects"
  | "disableRetake"
  | "disableMirrorToggle"
  | "disableTimerControl"
  | "disableAutoMode"
  | "disablePrinting"
  | "disableQrShare"
  | "allowDirectDownload"
  | "disableLiveOutputs"
  | "disableBackToBooth"
> = {
  disableLogin: true,
  disableEditing: true,
  disableLanguageSwitch: false,
  disableThemeSwitch: false,
  disableTutorial: false,
  disableCloudTemplates: false,
  disableCatalogFilters: false,
  disableTemplateSocial: false,
  allowBackToCatalog: false,
  disableCameraSelect: true,
  disableEffects: false,
  disableRetake: false,
  disableMirrorToggle: false,
  disableTimerControl: false,
  disableAutoMode: false,
  disablePrinting: false,
  disableQrShare: false,
  allowDirectDownload: false,
  disableLiveOutputs: false,
  disableBackToBooth: false,
};

function mergeKioskOptions(device?: KioskDevice | null): DeviceKioskOptions {
  return {
    ...DEFAULT_KIOSK_OPTIONS,
    ...(device?.hardware_config?.kioskOptions ?? {}),
  };
}

function sameKioskOptions(left: DeviceKioskOptions, right: DeviceKioskOptions): boolean {
  return (Object.keys(DEFAULT_KIOSK_OPTIONS) as Array<keyof DeviceKioskOptions>).every((key) => {
    if (
      key === "kioskActive" ||
      key === "termsEnabled" ||
      key === "termsTitle" ||
      key === "customTermsMarkdown"
    ) {
      return true;
    }
    return left[key] === right[key];
  });
}

export function KioskOptionsManager({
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
  const [draft, setDraft] = useState<DeviceKioskOptions>(() => {
    const initial =
      initialDevices.find((d) => isDeviceOnline(d.last_seen_at)) ??
      initialDevices[0] ??
      null;
    return mergeKioskOptions(initial);
  });
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTogglingMode, setIsTogglingMode] = useState(false);
  const [isResettingHome, setIsResettingHome] = useState(false);
  const [confirmResetHome, setConfirmResetHome] = useState(false);
  const pendingSaveRef = useRef<DeviceKioskOptions | null>(null);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) ?? devices[0] ?? null,
    [devices, selectedDeviceId]
  );

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel(`kiosk_options_devices:${tenantId}`)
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
    const incoming = mergeKioskOptions(selectedDevice);
    if (pendingSaveRef.current) {
      if (!sameKioskOptions(incoming, pendingSaveRef.current)) return;
      pendingSaveRef.current = null;
    }
    setDraft(incoming);
  }, [selectedDevice, isDirty]);

  function handleSelectDevice(nextId: string) {
    pendingSaveRef.current = null;
    setSelectedDeviceId(nextId);
    const nextDev = devices.find((d) => d.id === nextId) ?? null;
    setDraft(mergeKioskOptions(nextDev));
    setIsDirty(false);
  }

  function updateField<K extends keyof DeviceKioskOptions>(
    key: K,
    value: DeviceKioskOptions[K]
  ) {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  }

  function toggleBool(key: BoolOptionKey, next: boolean) {
    updateField(key, next);
  }

  async function pushKioskOptions(
    targetDevices: KioskDevice[],
    kioskOptionsPayload: Partial<DeviceKioskOptions>,
    successMsg: string
  ) {
    if (targetDevices.length === 0) return;
    const results = await Promise.allSettled(
      targetDevices.map(async (dev) => {
        const res = await fetch(`/api/devices/${dev.id}/command`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commandType: "update_hardware_settings",
            payload: { kioskOptions: kioskOptionsPayload },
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
          : t("kioskOptions.sendFailed"),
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
      const {
        kioskActive: _omitActive,
        termsEnabled: _omitTermsEnabled,
        termsTitle: _omitTermsTitle,
        customTermsMarkdown: _omitTermsMarkdown,
        ...optionsWithoutActive
      } = draft;
      const ok = await pushKioskOptions(
        [selectedDevice],
        optionsWithoutActive,
        t("kioskOptions.appliedToDevice", { device: selectedDevice.device_name })
      );
      if (ok) {
        pendingSaveRef.current = mergeKioskOptions({
          hardware_config: { kioskOptions: draft },
        } as KioskDevice);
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
      const {
        kioskActive: _omitActive,
        termsEnabled: _omitTermsEnabled,
        termsTitle: _omitTermsTitle,
        customTermsMarkdown: _omitTermsMarkdown,
        ...optionsWithoutActive
      } = draft;
      const ok = await pushKioskOptions(
        onlineDevices,
        optionsWithoutActive,
        t("kioskOptions.appliedToOnline", { count: onlineDevices.length })
      );
      if (ok) {
        pendingSaveRef.current = mergeKioskOptions({
          hardware_config: { kioskOptions: draft },
        } as KioskDevice);
        setIsDirty(false);
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleKioskActive() {
    if (!selectedDevice) return;
    const nextActive = !Boolean(draft.kioskActive);
    setIsTogglingMode(true);
    try {
      const ok = await pushKioskOptions(
        [selectedDevice],
        { kioskActive: nextActive },
        nextActive
          ? t("kioskOptions.enterSent", { device: selectedDevice.device_name })
          : t("kioskOptions.exitSent", { device: selectedDevice.device_name })
      );
      if (ok) {
        setDraft((prev) => ({ ...prev, kioskActive: nextActive }));
      }
    } finally {
      setIsTogglingMode(false);
    }
  }

  async function handleResetToHomepage() {
    if (!selectedDevice || !draft.kioskActive) return;
    setIsResettingHome(true);
    try {
      const res = await fetch(`/api/devices/${selectedDevice.id}/command`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commandType: "reset_to_idle" }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(
          json.error ||
            t("kioskOptions.resetFailedTo", { device: selectedDevice.device_name })
        );
      }
      setConfirmResetHome(false);
      showToast(
        t("kioskOptions.resetSent", { device: selectedDevice.device_name }),
        "success"
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : t("kioskOptions.resetFailed"),
        "error"
      );
    } finally {
      setIsResettingHome(false);
    }
  }

  function handleResetDefaults() {
    setDraft((prev) => ({
      ...prev,
      ...RESTRICTION_RESET_VALUES,
    }));
    setIsDirty(true);
  }

  if (devices.length === 0) {
    return (
      <div className="rounded-[16px] border border-border bg-card p-8 text-center">
        <MonitorSmartphone className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
        <p className="text-base font-bold text-foreground">
          {t("kioskShared.noDevicesTitle")}
        </p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          {t("kioskOptions.emptyDesc")}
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
  const hasKioskSnapshot = Boolean(selectedDevice?.hardware_config?.kioskOptions);

  return (
    <div className="flex flex-col gap-6 pb-10">
      {/* Device Target Bar */}
      <div className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.04em] text-muted-foreground">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                onlineSelected ? "bg-[hsl(var(--ok-fg))]" : "bg-muted-foreground/40"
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
          {!hasKioskSnapshot && (
            <span className="text-xs text-muted-foreground">
              {t("kioskOptions.waitingHeartbeat")}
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

      {/* 1. MODE KIOSK */}
      <HigSettingsSection
        title={t("kioskOptions.modeTitle")}
        footer={t("kioskOptions.modeFooter")}
      >
        <HigSettingsRow
          label={
            <span>
              {t("kioskOptions.statusLabel")}{" "}
              <span
                className={
                  draft.kioskActive
                    ? "text-[hsl(var(--ok-fg))]"
                    : "text-muted-foreground"
                }
              >
                {draft.kioskActive
                  ? t("kioskOptions.statusOn")
                  : t("kioskOptions.statusOff")}
              </span>
            </span>
          }
          description={t("kioskOptions.modeDesc")}
        >
          <div className="flex flex-wrap items-center justify-end gap-2">
            {draft.kioskActive && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={
                  isResettingHome || isTogglingMode || !selectedDevice
                }
                onClick={() => setConfirmResetHome(true)}
              >
                {isResettingHome ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    {t("kioskShared.sendingShort")}
                  </>
                ) : (
                  <>
                    <Home className="h-4 w-4" />
                    {t("kioskOptions.resetHome")}
                  </>
                )}
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant={draft.kioskActive ? "outline" : "default"}
              disabled={isTogglingMode || isResettingHome || !selectedDevice}
              onClick={handleToggleKioskActive}
            >
              {isTogglingMode ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t("kioskShared.sending")}
                </>
              ) : draft.kioskActive ? (
                <>
                  <Minimize2 className="h-4 w-4" />
                  {t("kioskOptions.exitMode")}
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4" />
                  {t("kioskOptions.enterMode")}
                </>
              )}
            </Button>
          </div>
        </HigSettingsRow>
      </HigSettingsSection>

      <Dialog
        open={confirmResetHome}
        onOpenChange={(open) => {
          if (!isResettingHome) setConfirmResetHome(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("kioskOptions.resetHomeTitle")}</DialogTitle>
            <DialogDescription>
              {t("kioskOptions.resetHomeDesc", {
                device:
                  selectedDevice?.device_name ?? t("kioskShared.kioskFallback"),
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isResettingHome}
              onClick={() => setConfirmResetHome(false)}
            >
              {t("kioskShared.cancel")}
            </Button>
            <Button
              type="button"
              disabled={isResettingHome}
              onClick={handleResetToHomepage}
            >
              {isResettingHome ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t("kioskShared.sendingShort")}
                </>
              ) : (
                t("kioskOptions.resetHome")
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 2. SESI KIOSK */}
      <HigSettingsSection
        title={t("kioskOptions.sessionTitle")}
        footer={t("kioskOptions.sessionFooter")}
      >
        <HigSettingsRow
          htmlFor="kiosk-session-timer"
          label={t("kioskOptions.sessionTimer")}
          description={t("kioskOptions.sessionTimerDesc")}
        >
          <div className="w-24">
            <Input
              id="kiosk-session-timer"
              type="number"
              min={0}
              max={120}
              value={draft.sessionDurationMinutes}
              onChange={(e) => {
                const n = Number(e.target.value);
                updateField(
                  "sessionDurationMinutes",
                  Number.isFinite(n) ? Math.min(120, Math.max(0, Math.round(n))) : 0
                );
              }}
            />
          </div>
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-max-print"
          label={t("kioskOptions.maxPrints")}
          description={t("kioskOptions.maxPrintsDesc")}
        >
          <div className="w-24">
            <Input
              id="kiosk-max-print"
              type="number"
              min={0}
              max={20}
              value={draft.maxPrintCopies}
              onChange={(e) => {
                const n = Number(e.target.value);
                updateField(
                  "maxPrintCopies",
                  Number.isFinite(n) ? Math.min(20, Math.max(0, Math.round(n))) : 0
                );
              }}
            />
          </div>
        </HigSettingsRow>
      </HigSettingsSection>

      {/* 3. AKSES & HEADER */}
      <HigSettingsSection
        title={t("kioskOptions.accessTitle")}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResetDefaults}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t("kioskShared.resetDefault")}
          </Button>
        }
        footer={t("kioskOptions.accessFooter")}
      >
        <HigSettingsRow
          htmlFor="kiosk-disable-login"
          label={t("kioskOptions.disableLogin")}
          description={t("kioskOptions.disableLoginDesc")}
        >
          <HigSwitch
            id="kiosk-disable-login"
            checked={draft.disableLogin}
            onChange={(checked) => toggleBool("disableLogin", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-editing"
          label={t("kioskOptions.disableEditing")}
          description={t("kioskOptions.disableEditingDesc")}
        >
          <HigSwitch
            id="kiosk-disable-editing"
            checked={draft.disableEditing}
            onChange={(checked) => toggleBool("disableEditing", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-lang"
          label={t("kioskOptions.hideLang")}
          description={t("kioskOptions.hideLangDesc")}
        >
          <HigSwitch
            id="kiosk-disable-lang"
            checked={draft.disableLanguageSwitch}
            onChange={(checked) => toggleBool("disableLanguageSwitch", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-theme"
          label={t("kioskOptions.hideTheme")}
          description={t("kioskOptions.hideThemeDesc")}
        >
          <HigSwitch
            id="kiosk-disable-theme"
            checked={draft.disableThemeSwitch}
            onChange={(checked) => toggleBool("disableThemeSwitch", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-tutorial"
          label={t("kioskOptions.disableTutorial")}
          description={t("kioskOptions.disableTutorialDesc")}
        >
          <HigSwitch
            id="kiosk-disable-tutorial"
            checked={draft.disableTutorial}
            onChange={(checked) => toggleBool("disableTutorial", checked)}
          />
        </HigSettingsRow>
      </HigSettingsSection>

      {/* 5. KATALOG & NAVIGASI */}
      <HigSettingsSection title={t("kioskOptions.catalogTitle")}>
        <HigSettingsRow
          htmlFor="kiosk-disable-cloud"
          label={t("kioskOptions.localOnly")}
          description={t("kioskOptions.localOnlyDesc")}
        >
          <HigSwitch
            id="kiosk-disable-cloud"
            checked={draft.disableCloudTemplates}
            onChange={(checked) => toggleBool("disableCloudTemplates", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-filters"
          label={t("kioskOptions.hideFilters")}
          description={t("kioskOptions.hideFiltersDesc")}
        >
          <HigSwitch
            id="kiosk-disable-filters"
            checked={draft.disableCatalogFilters}
            onChange={(checked) => toggleBool("disableCatalogFilters", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-social"
          label={t("kioskOptions.hideSocial")}
          description={t("kioskOptions.hideSocialDesc")}
        >
          <HigSwitch
            id="kiosk-disable-social"
            checked={draft.disableTemplateSocial}
            onChange={(checked) => toggleBool("disableTemplateSocial", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-allow-back-catalog"
          label={t("kioskOptions.allowBackCatalog")}
          description={t("kioskOptions.allowBackCatalogDesc")}
        >
          <HigSwitch
            id="kiosk-allow-back-catalog"
            checked={draft.allowBackToCatalog}
            onChange={(checked) => toggleBool("allowBackToCatalog", checked)}
          />
        </HigSettingsRow>
      </HigSettingsSection>

      {/* 6. KAMERA BOOTH */}
      <HigSettingsSection title={t("kioskOptions.cameraTitle")}>
        <HigSettingsRow
          htmlFor="kiosk-disable-cam-select"
          label={t("kioskOptions.lockCamera")}
          description={t("kioskOptions.lockCameraDesc")}
        >
          <HigSwitch
            id="kiosk-disable-cam-select"
            checked={draft.disableCameraSelect}
            onChange={(checked) => toggleBool("disableCameraSelect", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-effects"
          label={t("kioskOptions.disableEffects")}
          description={t("kioskOptions.disableEffectsDesc")}
        >
          <HigSwitch
            id="kiosk-disable-effects"
            checked={draft.disableEffects}
            onChange={(checked) => toggleBool("disableEffects", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-retake"
          label={t("kioskOptions.disableRetake")}
          description={t("kioskOptions.disableRetakeDesc")}
        >
          <HigSwitch
            id="kiosk-disable-retake"
            checked={draft.disableRetake}
            onChange={(checked) => toggleBool("disableRetake", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-mirror"
          label={t("kioskOptions.hideMirror")}
          description={t("kioskOptions.hideMirrorDesc")}
        >
          <HigSwitch
            id="kiosk-disable-mirror"
            checked={draft.disableMirrorToggle}
            onChange={(checked) => toggleBool("disableMirrorToggle", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-timer-ctrl"
          label={t("kioskOptions.hideTimer")}
          description={t("kioskOptions.hideTimerDesc")}
        >
          <HigSwitch
            id="kiosk-disable-timer-ctrl"
            checked={draft.disableTimerControl}
            onChange={(checked) => toggleBool("disableTimerControl", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-auto-mode"
          label={t("kioskOptions.hideAuto")}
          description={t("kioskOptions.hideAutoDesc")}
        >
          <HigSwitch
            id="kiosk-disable-auto-mode"
            checked={draft.disableAutoMode}
            onChange={(checked) => toggleBool("disableAutoMode", checked)}
          />
        </HigSettingsRow>
      </HigSettingsSection>

      {/* 7. PRATINJAU, CETAK & BAGIKAN */}
      <HigSettingsSection title={t("kioskOptions.previewTitle")}>
        <HigSettingsRow
          htmlFor="kiosk-disable-printing"
          label={t("kioskOptions.disablePrinting")}
          description={t("kioskOptions.disablePrintingDesc")}
        >
          <HigSwitch
            id="kiosk-disable-printing"
            checked={draft.disablePrinting}
            onChange={(checked) => toggleBool("disablePrinting", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-qr"
          label={t("kioskOptions.disableQr")}
          description={t("kioskOptions.disableQrDesc")}
        >
          <HigSwitch
            id="kiosk-disable-qr"
            checked={draft.disableQrShare}
            onChange={(checked) => toggleBool("disableQrShare", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-allow-download"
          label={t("kioskOptions.allowDownload")}
          description={t("kioskOptions.allowDownloadDesc")}
        >
          <HigSwitch
            id="kiosk-allow-download"
            checked={draft.allowDirectDownload}
            onChange={(checked) => toggleBool("allowDirectDownload", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-live"
          label={t("kioskOptions.disableLive")}
          description={t("kioskOptions.disableLiveDesc")}
        >
          <HigSwitch
            id="kiosk-disable-live"
            checked={draft.disableLiveOutputs}
            onChange={(checked) => toggleBool("disableLiveOutputs", checked)}
          />
        </HigSettingsRow>

        <HigSettingsRow
          htmlFor="kiosk-disable-back-booth"
          label={t("kioskOptions.disableBackBooth")}
          description={t("kioskOptions.disableBackBoothDesc")}
        >
          <HigSwitch
            id="kiosk-disable-back-booth"
            checked={draft.disableBackToBooth}
            onChange={(checked) => toggleBool("disableBackToBooth", checked)}
          />
        </HigSettingsRow>
      </HigSettingsSection>

      {/* Bottom Save Bar */}
      {isDirty && (
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-primary/30 bg-card/95 px-4 py-3 shadow-lg backdrop-blur">
          <p className="text-sm font-semibold text-foreground">
            {t("kioskOptions.unsavedBefore")}{" "}
            <span className="text-primary">{selectedDevice?.device_name}</span>
            {t("kioskOptions.unsavedAfter")}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => {
                pendingSaveRef.current = null;
                setDraft(mergeKioskOptions(selectedDevice));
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
    </div>
  );
}
