"use client";

import { useState } from "react";
import { formatIdr } from "@/lib/utils";
import { localeToBcp47 } from "@/lib/i18n/config";
import type { Voucher, VoucherDiscountType } from "@/types/database";
import { Button } from "@/components/ui/button";
import {
  HigSegmented,
  HigSettingsRow,
  HigSettingsSection,
  HigSwitch,
} from "@/components/ui/hig-settings";
import { Input } from "@/components/ui/input";
import { showToast } from "@/components/ui/toast";
import { useI18n } from "@/components/i18n-provider";
import { Check, ChevronDown, Copy, Shuffle, TicketPercent, Trash2 } from "lucide-react";

function randomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  // 32 divides 256 evenly, so byte % 32 has no modulo bias
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  let out = "IB-";
  for (const byte of bytes) {
    out += chars[byte % chars.length];
  }
  return out;
}

export function VouchersManager({
  initialVouchers,
  devices,
}: {
  initialVouchers: Voucher[];
  devices: Array<{ id: string; device_name: string }>;
}) {
  const { t, locale } = useI18n();
  const [vouchers, setVouchers] = useState<Voucher[]>(initialVouchers);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] =
    useState<VoucherDiscountType>("free");
  const [discountValue, setDiscountValue] = useState("10000");
  const [maxUses, setMaxUses] = useState("1");
  const [deviceId, setDeviceId] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const deviceNameById = new Map(devices.map((d) => [d.id, d.device_name]));

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/tenant/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          discountType,
          discountValue: discountType === "free" ? 0 : Number(discountValue),
          maxUses: Number(maxUses) || 1,
          deviceId: deviceId || null,
          expiresAt: expiresAt ? `${expiresAt}T23:59:59+07:00` : null,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        voucher?: Voucher;
        error?: string;
      };
      if (!res.ok || !json.voucher) {
        throw new Error(json.error || t("vouchers.createFailed"));
      }
      setVouchers((prev) => [json.voucher!, ...prev]);
      setCode("");
      const okMsg = t("vouchers.createSuccess", { code: json.voucher.code });
      showToast(okMsg, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("vouchers.createFailed");
      showToast(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(voucher: Voucher) {
    setBusyRowId(voucher.id);
    try {
      const res = await fetch(`/api/tenant/vouchers/${voucher.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !voucher.is_active }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        voucher?: Voucher;
        error?: string;
      };
      if (!res.ok || !json.voucher) {
        throw new Error(json.error || t("vouchers.updateFailed"));
      }
      setVouchers((prev) =>
        prev.map((v) => (v.id === json.voucher!.id ? json.voucher! : v))
      );
      showToast(
        json.voucher.is_active
          ? t("vouchers.activated", { code: json.voucher.code })
          : t("vouchers.deactivated", { code: json.voucher.code }),
        "success"
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t("vouchers.updateFailed");
      showToast(msg, "error");
    } finally {
      setBusyRowId(null);
    }
  }

  async function handleDelete(voucher: Voucher) {
    setBusyRowId(voucher.id);
    try {
      const res = await fetch(`/api/tenant/vouchers/${voucher.id}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || t("vouchers.deleteFailed"));
      }
      setVouchers((prev) => prev.filter((v) => v.id !== voucher.id));
      const okMsg = t("vouchers.deleteSuccess", { code: voucher.code });
      showToast(okMsg, "success");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t("vouchers.deleteFailed");
      showToast(msg, "error");
    } finally {
      setBusyRowId(null);
    }
  }

  async function copyCode(voucher: Voucher) {
    try {
      await navigator.clipboard.writeText(voucher.code);
      setCopiedId(voucher.id);
      showToast(t("vouchers.copySuccess", { code: voucher.code }), "success");
      setTimeout(() => {
        setCopiedId((cur) => (cur === voucher.id ? null : cur));
      }, 1500);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate}>
        <HigSettingsSection title={t("vouchers.createTitle")}>
          <HigSettingsRow
            icon={<TicketPercent className="h-4 w-4" />}
            label={t("vouchers.codeLabel")}
            description={t("vouchers.codeDesc")}
            htmlFor="voucherCode"
          >
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <Input
                id="voucherCode"
                required
                placeholder={t("vouchers.codePlaceholder")}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full font-mono uppercase sm:w-48"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => setCode(randomCode())}
                title={t("vouchers.randomTitle")}
                className="shrink-0"
              >
                <Shuffle className="h-4 w-4" />
                {t("vouchers.random")}
              </Button>
            </div>
          </HigSettingsRow>

          <HigSettingsRow
            label={t("vouchers.discountType")}
            description={t("vouchers.discountTypeDesc")}
          >
            <HigSegmented
              ariaLabel={t("vouchers.discountTypeAria")}
              value={discountType}
              onChange={(val) => {
                setDiscountType(val);
                if (val === "percent") setDiscountValue("25");
                else if (val === "fixed") setDiscountValue("10000");
              }}
              options={[
                { value: "free", label: t("vouchers.free") },
                { value: "fixed", label: t("vouchers.fixed") },
                { value: "percent", label: t("vouchers.percent") },
              ]}
            />
          </HigSettingsRow>

          {discountType !== "free" && (
            <HigSettingsRow
              label={
                discountType === "percent"
                  ? t("vouchers.percentLabel")
                  : t("vouchers.fixedLabel")
              }
              description={
                discountType === "percent"
                  ? t("vouchers.percentDesc")
                  : t("vouchers.fixedDesc")
              }
              htmlFor="voucherDiscountValue"
            >
              <Input
                id="voucherDiscountValue"
                type="number"
                required
                min={discountType === "percent" ? 1 : 1000}
                max={discountType === "percent" ? 100 : 100_000_000}
                placeholder={discountType === "percent" ? "25" : "10000"}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full tabular-nums sm:w-40"
              />
            </HigSettingsRow>
          )}

          <HigSettingsRow
            label={t("vouchers.quota")}
            description={t("vouchers.quotaDesc")}
            htmlFor="voucherMaxUses"
          >
            <Input
              id="voucherMaxUses"
              type="number"
              required
              min={1}
              placeholder="1"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              className="w-full tabular-nums sm:w-32"
            />
          </HigSettingsRow>

          <HigSettingsRow
            label={t("vouchers.targetDevice")}
            description={t("vouchers.targetDeviceDesc")}
            htmlFor="voucherDeviceId"
          >
            <div className="relative w-full sm:w-56">
              <select
                id="voucherDeviceId"
                aria-label={t("vouchers.targetDeviceAria")}
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                className="h-12 w-full cursor-pointer appearance-none truncate rounded-[12px] border border-input bg-background pl-3.5 pr-9 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">{t("vouchers.allMachines")}</option>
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
          </HigSettingsRow>

          <HigSettingsRow
            label={t("vouchers.expires")}
            description={t("vouchers.expiresDesc")}
            htmlFor="voucherExpiresAt"
          >
            <Input
              id="voucherExpiresAt"
              type="date"
              aria-label={t("vouchers.expiresAria")}
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full sm:w-48"
            />
          </HigSettingsRow>

          <HigSettingsRow stacked>
            <div className="flex justify-end">
              <Button type="submit" disabled={busy}>
                <TicketPercent className="h-4 w-4" />
                {busy ? t("vouchers.saving") : t("vouchers.create")}
              </Button>
            </div>
          </HigSettingsRow>
        </HigSettingsSection>
      </form>

      <HigSettingsSection
        title={t("vouchers.listTitle")}
        footer={t("vouchers.listFooter")}
      >
        {vouchers.length === 0 ? (
          <HigSettingsRow
            label={t("vouchers.emptyTitle")}
            description={t("vouchers.emptyDesc")}
          />
        ) : (
          vouchers.map((v) => {
            const descParts: string[] = [];
            if (v.discount_type === "free") descParts.push(t("vouchers.freeFull"));
            else if (v.discount_type === "fixed")
              descParts.push(
                t("vouchers.discountFixed", { value: formatIdr(v.discount_value) })
              );
            else
              descParts.push(
                t("vouchers.discountPercent", { value: v.discount_value })
              );

            descParts.push(
              t("vouchers.used", { used: v.used_count, max: v.max_uses })
            );
            if (v.device_id) {
              descParts.push(
                deviceNameById.get(v.device_id) ?? t("vouchers.specificMachine")
              );
            } else {
              descParts.push(t("vouchers.allMachinesLower"));
            }
            if (v.expires_at) {
              descParts.push(
                t("vouchers.exp", {
                  date: new Date(v.expires_at).toLocaleDateString(
                    localeToBcp47(locale),
                    {
                      timeZone: "Asia/Jakarta",
                    }
                  ),
                })
              );
            }

            return (
              <HigSettingsRow
                key={v.id}
                icon={<TicketPercent className="h-4 w-4" />}
                label={
                  <span className="inline-flex items-center gap-2 font-mono font-bold">
                    {v.code}
                    <button
                      type="button"
                      onClick={() => copyCode(v)}
                      aria-label={t("vouchers.copyAria", { code: v.code })}
                      className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      {copiedId === v.id ? (
                        <Check className="h-3.5 w-3.5 text-[hsl(var(--ok-fg))]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </span>
                }
                description={descParts.join(" · ")}
              >
                <div className="flex items-center gap-3">
                  <HigSwitch
                    checked={v.is_active}
                    disabled={busyRowId === v.id}
                    ariaLabel={t("vouchers.toggleAria", { code: v.code })}
                    onChange={() => handleToggleActive(v)}
                  />
                  <Button
                    type="button"
                    variant="dangerOutline"
                    disabled={busyRowId === v.id}
                    onClick={() => handleDelete(v)}
                    className="h-10 rounded-[10px] px-3"
                  >
                    <Trash2 className="h-4 w-4" />
                    {t("vouchers.delete")}
                  </Button>
                </div>
              </HigSettingsRow>
            );
          })
        )}
      </HigSettingsSection>
    </div>
  );
}
