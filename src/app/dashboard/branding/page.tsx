import { redirect } from "next/navigation";
import { Palette } from "lucide-react";
import { getServerTranslator } from "@/lib/i18n/server";
import { getDashboardContext } from "@/lib/dashboardAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { KioskDevice } from "@/types/database";
import { KioskBrandingManager } from "@/components/dashboard/kiosk-branding-manager";
import {
  HigSettingsHeader,
  HigSettingsPane,
} from "@/components/ui/hig-settings";

export const dynamic = "force-dynamic";

export default async function KioskBrandingPage() {
  const ctx = await getDashboardContext({ autoProvision: true });
  if (!ctx) redirect("/login");
  const { t } = await getServerTranslator();

  const admin = createSupabaseAdminClient();
  const { data: devices } = await admin
    .from("kiosk_devices")
    .select("*")
    .eq("tenant_id", ctx.tenant.id)
    .order("created_at", { ascending: false })
    .returns<KioskDevice[]>();

  return (
    <HigSettingsPane>
      <HigSettingsHeader
        icon={<Palette className="h-5 w-5" />}
        title={t("pages.brandingTitle")}
        subtitle={t("pages.brandingSubtitle")}
      />

      <KioskBrandingManager
        key={ctx.tenant.id}
        tenantId={ctx.tenant.id}
        initialDevices={devices ?? []}
      />
    </HigSettingsPane>
  );
}
