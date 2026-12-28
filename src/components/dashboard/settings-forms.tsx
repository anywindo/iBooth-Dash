"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { PaymentEnvironment, Tenant } from "@/types/database";
import { Button } from "@/components/ui/button";
import {
  HigSegmented,
  HigSettingsRow,
  HigSettingsSection,
  HigSwitch,
} from "@/components/ui/hig-settings";
import { Input } from "@/components/ui/input";
import { showToast } from "@/components/ui/toast";
import { useI18n, useT } from "@/components/i18n-provider";
import { Bell, Check, Copy, KeyRound, Store, Webhook } from "lucide-react";
import { cn } from "@/lib/utils";

function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

function formatGroupedNumber(digits: string, locale: string) {
  if (!digits) return "";
  return Number(digits).toLocaleString(locale === "id" ? "id-ID" : "en-US");
}

function SettingsNumberField({
  id,
  value,
  onChange,
  locale,
  prefix,
  suffix,
  placeholder,
  required = false,
}: {
  id: string;
  value: string;
  onChange: (digits: string) => void;
  locale: string;
  prefix?: string;
  suffix?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div className="flex h-10 w-full items-center overflow-hidden rounded-[8px] border border-input bg-background focus-within:border-primary focus-within:ring-[3px] focus-within:ring-[var(--accent-bg)] sm:w-64">
      {prefix ? (
        <span className="shrink-0 pl-3.5 text-sm font-semibold text-muted-foreground">
          {prefix}
        </span>
      ) : null}
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        required={required}
        placeholder={placeholder}
        value={formatGroupedNumber(value, locale)}
        onChange={(e) => onChange(digitsOnly(e.target.value))}
        className={cn(
          "h-full rounded-none border-0 bg-transparent px-2.5 text-right tabular-nums shadow-none focus-visible:border-transparent focus-visible:ring-0",
          prefix ? "pl-2" : "pl-3.5",
          suffix ? "pr-2" : "pr-3.5"
        )}
      />
      {suffix ? (
        <span className="shrink-0 pr-3.5 text-sm font-semibold text-muted-foreground">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}

export function MerchantSettingsForm({
  initialTenant,
}: {
  initialTenant: Tenant;
}) {
  const t = useT();
  const { locale } = useI18n();
  const router = useRouter();
  const [merchantName, setMerchantName] = useState(initialTenant.merchant_name);
  const [defaultPriceIdr, setDefaultPriceIdr] = useState(
    String(initialTenant.default_price_idr)
  );
  const [reprintPriceIdr, setReprintPriceIdr] = useState(
    initialTenant.reprint_price_idr != null
      ? String(initialTenant.reprint_price_idr)
      : ""
  );
  const [qrisExpirySeconds, setQrisExpirySeconds] = useState(
    String(initialTenant.qris_expiry_seconds)
  );
  const [savingTenant, setSavingTenant] = useState(false);

  async function handleSaveTenant(e: React.FormEvent) {
    e.preventDefault();
    setSavingTenant(true);
    try {
      const res = await fetch("/api/tenant/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantName,
          defaultPriceIdr: Number(defaultPriceIdr),
          reprintPriceIdr: reprintPriceIdr.trim()
            ? Number(reprintPriceIdr)
            : null,
          qrisExpirySeconds: Number(qrisExpirySeconds),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || t("settingsForms.saveMerchantFailed"));
      }
      const okMsg = t("settingsForms.merchantSaved");
      showToast(okMsg, "success");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("settingsForms.saveFailed");
      showToast(msg, "error");
    } finally {
      setSavingTenant(false);
    }
  }

  return (
    <form onSubmit={handleSaveTenant}>
      <HigSettingsSection
        title={t("settingsForms.merchantTitle")}
        footer={t("settingsForms.merchantFooter")}
      >
        <HigSettingsRow
          icon={<Store className="h-4 w-4" />}
          label={t("settingsForms.merchantName")}
          htmlFor="merchantName"
        >
          <Input
            id="merchantName"
            required
            value={merchantName}
            onChange={(e) => setMerchantName(e.target.value)}
            className="w-full sm:w-64"
          />
        </HigSettingsRow>

        <HigSettingsRow
          label={t("settingsForms.sessionPrice")}
          description={t("settingsForms.sessionPriceDesc")}
          htmlFor="defaultPriceIdr"
        >
          <SettingsNumberField
            id="defaultPriceIdr"
            required
            locale={locale}
            prefix="Rp"
            value={digitsOnly(defaultPriceIdr)}
            onChange={setDefaultPriceIdr}
          />
        </HigSettingsRow>

        <HigSettingsRow
          label={t("settingsForms.reprintPrice")}
          description={t("settingsForms.reprintPriceDesc")}
          htmlFor="reprintPriceIdr"
        >
          <SettingsNumberField
            id="reprintPriceIdr"
            locale={locale}
            prefix="Rp"
            placeholder={t("settingsForms.reprintPlaceholder")}
            value={digitsOnly(reprintPriceIdr)}
            onChange={setReprintPriceIdr}
          />
        </HigSettingsRow>

        <HigSettingsRow
          label={t("settingsForms.paymentTimeout")}
          description={t("settingsForms.paymentTimeoutDesc")}
          htmlFor="qrisExpirySeconds"
        >
          <SettingsNumberField
            id="qrisExpirySeconds"
            required
            locale={locale}
            suffix={t("settingsForms.secondsUnit")}
            value={digitsOnly(qrisExpirySeconds)}
            onChange={setQrisExpirySeconds}
          />
        </HigSettingsRow>

        <HigSettingsRow stacked>
          <div className="flex justify-end">
            <Button type="submit" disabled={savingTenant}>
              {savingTenant
                ? t("common.saving")
                : t("settingsForms.saveMerchant")}
            </Button>
          </div>
        </HigSettingsRow>
      </HigSettingsSection>
    </form>
  );
}

export function MidtransSettingsForm({
  initialPaymentConfig,
  canManagePayment = true,
}: {
  initialPaymentConfig: {
    environment: PaymentEnvironment;
    merchantId: string;
    serverKeyHint: string | null;
    isEnabled: boolean;
  };
  canManagePayment?: boolean;
}) {
  const t = useT();
  const [environment, setEnvironment] = useState<PaymentEnvironment>(
    initialPaymentConfig.environment
  );
  const [merchantId, setMerchantId] = useState(initialPaymentConfig.merchantId);
  const [serverKey, setServerKey] = useState("");
  const [serverKeyHint, setServerKeyHint] = useState<string | null>(
    initialPaymentConfig.serverKeyHint
  );
  const [isEnabled, setIsEnabled] = useState(initialPaymentConfig.isEnabled);
  const [accountPassword, setAccountPassword] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);
  const [testingPayment, setTestingPayment] = useState(false);

  const [webhookUrl, setWebhookUrl] = useState("/api/webhooks/midtrans");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setWebhookUrl(`${window.location.origin}/api/webhooks/midtrans`);
  }, []);

  async function handleSavePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!canManagePayment) return;
    if (!accountPassword) {
      showToast(t("settingsForms.needPassword"), "error");
      return;
    }
    setSavingPayment(true);
    try {
      const res = await fetch("/api/tenant/payment-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          environment,
          merchantId,
          serverKey,
          isEnabled,
          password: accountPassword,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        config?: { serverKeyHint?: string };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || t("settingsForms.saveMidtransFailed"));
      }
      if (json.config?.serverKeyHint) {
        setServerKeyHint(json.config.serverKeyHint);
      }
      setServerKey("");
      setAccountPassword("");
      const okMsg = t("settingsForms.midtransSaved");
      showToast(okMsg, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("settingsForms.saveFailed");
      showToast(msg, "error");
    } finally {
      setSavingPayment(false);
    }
  }

  async function handleTestPayment() {
    setTestingPayment(true);
    try {
      const res = await fetch("/api/tenant/payment-config/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          environment,
          serverKey,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        throw new Error(
          json.message || json.error || t("settingsForms.midtransTestFailed")
        );
      }
      const okMsg = json.message || t("settingsForms.midtransValid");
      showToast(okMsg, "success");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t("settingsForms.midtransTestError");
      showToast(msg, "error");
    } finally {
      setTestingPayment(false);
    }
  }

  async function copyWebhookUrl() {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopied(true);
      showToast(t("settingsForms.webhookCopied"), "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSavePayment}>
        <HigSettingsSection
          title={t("settingsForms.midtransTitle")}
          footer={t("settingsForms.midtransFooter")}
        >
          <HigSettingsRow
            icon={<KeyRound className="h-4 w-4" />}
            label={t("settingsForms.midtransEnv")}
          >
            <HigSegmented
              ariaLabel={t("settingsForms.midtransEnv")}
              value={environment}
              onChange={setEnvironment}
              options={[
                { value: "sandbox", label: t("settingsForms.sandbox") },
                { value: "production", label: t("settingsForms.production") },
              ]}
            />
          </HigSettingsRow>

          <HigSettingsRow
            label={t("settingsForms.merchantId")}
            description={t("settingsForms.optional")}
            htmlFor="merchantId"
          >
            <Input
              id="merchantId"
              placeholder="G123456789"
              value={merchantId}
              onChange={(e) => setMerchantId(e.target.value)}
              className="w-full sm:w-64"
            />
          </HigSettingsRow>

          <HigSettingsRow
            label={t("settingsForms.serverKey")}
            description={
              serverKeyHint
                ? t("settingsForms.serverKeySaved", { hint: serverKeyHint })
                : t("settingsForms.serverKeyHint")
            }
            htmlFor="serverKey"
          >
            <Input
              id="serverKey"
              type="password"
              autoComplete="off"
              placeholder={
                serverKeyHint
                  ? t("settingsForms.serverKeyKeep")
                  : t("settingsForms.serverKeyPlaceholder")
              }
              value={serverKey}
              onChange={(e) => setServerKey(e.target.value)}
              className="w-full sm:w-64"
            />
          </HigSettingsRow>

          <HigSettingsRow
            label={t("settingsForms.enablePayment")}
            description={t("settingsForms.enablePaymentDesc")}
          >
            <HigSwitch
              checked={isEnabled}
              onChange={setIsEnabled}
              disabled={!canManagePayment}
              ariaLabel={t("settingsForms.enablePayment")}
            />
          </HigSettingsRow>

          <HigSettingsRow
            label={t("settingsForms.confirmPassword")}
            description={
              canManagePayment
                ? t("settingsForms.confirmPasswordDesc")
                : t("settingsForms.ownerOnly")
            }
            htmlFor="paymentAccountPassword"
          >
            <Input
              id="paymentAccountPassword"
              type="password"
              autoComplete="current-password"
              placeholder={t("settingsForms.ownerPasswordPlaceholder")}
              disabled={!canManagePayment}
              value={accountPassword}
              onChange={(e) => setAccountPassword(e.target.value)}
              className="w-full sm:w-64"
            />
          </HigSettingsRow>

          <HigSettingsRow stacked>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={!canManagePayment || testingPayment || savingPayment}
                onClick={handleTestPayment}
              >
                {testingPayment
                  ? t("settingsForms.testing")
                  : t("settingsForms.testConnection")}
              </Button>
              <Button
                type="submit"
                disabled={!canManagePayment || savingPayment || testingPayment}
              >
                {savingPayment
                  ? t("settingsForms.encrypting")
                  : t("settingsForms.saveMidtrans")}
              </Button>
            </div>
          </HigSettingsRow>
        </HigSettingsSection>
      </form>

      <HigSettingsSection
        title={t("settingsForms.webhookTitle")}
        footer={t("settingsForms.webhookFooter")}
      >
        <HigSettingsRow
          icon={<Webhook className="h-4 w-4" />}
          label={t("settingsForms.paymentNotificationUrl")}
          stacked
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input readOnly value={webhookUrl} className="font-mono text-xs" />
            <Button
              type="button"
              variant="outline"
              onClick={copyWebhookUrl}
              className="shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[hsl(var(--ok-fg))]" />
                  {t("settingsForms.copied")}
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  {t("settingsForms.copyUrl")}
                </>
              )}
            </Button>
          </div>
        </HigSettingsRow>
      </HigSettingsSection>
    </div>
  );
}

export function AlertSettingsForm({
  initialTenant,
}: {
  initialTenant: Tenant;
}) {
  const t = useT();
  const [alertsEnabled, setAlertsEnabled] = useState(
    Boolean(initialTenant.alerts_enabled)
  );
  const [alertWebhookUrl, setAlertWebhookUrl] = useState(
    initialTenant.alert_webhook_url ?? ""
  );
  const [alertTelegramChatId, setAlertTelegramChatId] = useState(
    initialTenant.alert_telegram_chat_id ?? ""
  );
  const [alertLowPaperThreshold, setAlertLowPaperThreshold] = useState(
    String(initialTenant.alert_low_paper_threshold ?? 15)
  );
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [testingAlerts, setTestingAlerts] = useState(false);

  async function handleSaveAlerts(e: React.FormEvent) {
    e.preventDefault();
    setSavingAlerts(true);
    try {
      const res = await fetch("/api/tenant/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantName: initialTenant.merchant_name,
          defaultPriceIdr: initialTenant.default_price_idr,
          qrisExpirySeconds: initialTenant.qris_expiry_seconds,
          alertsEnabled,
          alertWebhookUrl: alertWebhookUrl.trim() || null,
          alertTelegramChatId: alertTelegramChatId.trim() || null,
          alertLowPaperThreshold: Number(alertLowPaperThreshold) || 15,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || t("settingsForms.saveAlertsFailed"));
      }
      const okMsg = t("settingsForms.alertsSaved");
      showToast(okMsg, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("settingsForms.saveFailed");
      showToast(msg, "error");
    } finally {
      setSavingAlerts(false);
    }
  }

  async function handleTestAlert() {
    setTestingAlerts(true);
    try {
      const res = await fetch("/api/tenant/alerts/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alertWebhookUrl,
          alertTelegramChatId,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || t("settingsForms.alertTestFailed"));
      }
      const okMsg = json.message || t("settingsForms.alertTestSent");
      showToast(okMsg, "success");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t("settingsForms.alertTestFailed");
      showToast(msg, "error");
    } finally {
      setTestingAlerts(false);
    }
  }

  return (
    <form onSubmit={handleSaveAlerts}>
      <HigSettingsSection
        title={t("settingsForms.alertsTitle")}
        footer={t("settingsForms.alertsFooter")}
      >
        <HigSettingsRow
          icon={<Bell className="h-4 w-4" />}
          label={t("settingsForms.enableAlerts")}
          description={t("settingsForms.enableAlertsDesc")}
        >
          <HigSwitch
            checked={alertsEnabled}
            onChange={setAlertsEnabled}
            ariaLabel={t("settingsForms.enableAlerts")}
          />
        </HigSettingsRow>

        <HigSettingsRow
          label={t("settingsForms.webhookUrl")}
          description={t("settingsForms.webhookUrlDesc")}
          htmlFor="alertWebhookUrl"
        >
          <Input
            id="alertWebhookUrl"
            type="url"
            placeholder="https://api.telegram.org/bot.../sendMessage"
            value={alertWebhookUrl}
            onChange={(e) => setAlertWebhookUrl(e.target.value)}
            className="w-full sm:w-72"
          />
        </HigSettingsRow>

        <HigSettingsRow
          label={t("settingsForms.telegramChatId")}
          description={t("settingsForms.telegramChatIdDesc")}
          htmlFor="alertTelegramChatId"
        >
          <Input
            id="alertTelegramChatId"
            placeholder="-1001234567890"
            value={alertTelegramChatId}
            onChange={(e) => setAlertTelegramChatId(e.target.value)}
            className="w-full sm:w-48"
          />
        </HigSettingsRow>

        <HigSettingsRow
          label={t("settingsForms.lowPaper")}
          description={t("settingsForms.lowPaperDesc")}
          htmlFor="alertLowPaperThreshold"
        >
          <Input
            id="alertLowPaperThreshold"
            type="number"
            min={1}
            max={500}
            value={alertLowPaperThreshold}
            onChange={(e) => setAlertLowPaperThreshold(e.target.value)}
            className="w-full tabular-nums sm:w-32"
          />
        </HigSettingsRow>

        <HigSettingsRow stacked>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={testingAlerts || savingAlerts}
              onClick={handleTestAlert}
            >
              {testingAlerts
                ? t("settingsForms.sending")
                : t("settingsForms.testAlert")}
            </Button>
            <Button type="submit" disabled={savingAlerts || testingAlerts}>
              {savingAlerts ? t("common.saving") : t("settingsForms.saveAlerts")}
            </Button>
          </div>
        </HigSettingsRow>
      </HigSettingsSection>
    </form>
  );
}
