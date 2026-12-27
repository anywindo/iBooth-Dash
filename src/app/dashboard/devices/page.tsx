import { redirect } from "next/navigation";
import { getServerTranslator } from "@/lib/i18n/server";
import { getDashboardContext } from "@/lib/dashboardAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { DeviceCommand, KioskDevice } from "@/types/database";
import { DevicesManager } from "@/components/dashboard/devices-manager";
import {
  HigSettingsHeader,
  HigSettingsPane,
} from "@/components/ui/hig-settings";

export const dynamic = "force-dynamic";

export default async function DevicesPage() {
  const ctx = await getDashboardContext({ autoProvision: true });
  if (!ctx) redirect("/login");
  const { t } = await getServerTranslator();

  const admin = createSupabaseAdminClient();
  const [devicesRes, commandsRes] = await Promise.all([
    admin
      .from("kiosk_devices")
      .select("*")
      .eq("tenant_id", ctx.tenant.id)
      .order("created_at", { ascending: false })
      .returns<KioskDevice[]>(),
    admin
      .from("device_commands")
      .select("*")
      .eq("tenant_id", ctx.tenant.id)
      .order("created_at", { ascending: false })
      .limit(50)
      .returns<DeviceCommand[]>(),
  ]);

  return (
    <HigSettingsPane>
      <HigSettingsHeader
        title={t("pages.devicesTitle")}
        subtitle={t("pages.devicesSubtitle")}
      />

      <DevicesManager
        key={ctx.tenant.id}
        tenantId={ctx.tenant.id}
        initialDevices={devicesRes.data ?? []}
        initialCommands={commandsRes.data ?? []}
      />
    </HigSettingsPane>
  );
}
