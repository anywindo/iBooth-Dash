import { redirect } from "next/navigation";
import { getServerTranslator } from "@/lib/i18n/server";
import { getDashboardContext } from "@/lib/dashboardAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { KioskDevice, Voucher } from "@/types/database";
import { VouchersManager } from "@/components/dashboard/vouchers-manager";
import {
  HigSettingsHeader,
  HigSettingsPane,
} from "@/components/ui/hig-settings";

export const dynamic = "force-dynamic";

export default async function SettingsVouchersPage() {
  const ctx = await getDashboardContext({ autoProvision: true });
  if (!ctx) redirect("/login");
  const { t } = await getServerTranslator();

  const admin = createSupabaseAdminClient();
  const [vouchersRes, devicesRes] = await Promise.all([
    admin
      .from("vouchers")
      .select("*")
      .eq("tenant_id", ctx.tenant.id)
      .order("created_at", { ascending: false })
      .returns<Voucher[]>(),
    admin
      .from("kiosk_devices")
      .select("id, device_name")
      .eq("tenant_id", ctx.tenant.id)
      .returns<Pick<KioskDevice, "id" | "device_name">[]>(),
  ]);

  return (
    <HigSettingsPane>
      <HigSettingsHeader
        title={t("pages.vouchersTitle")}
        subtitle={t("pages.vouchersSubtitle")}
      />

      <VouchersManager
        key={`vouchers-${ctx.tenant.id}`}
        initialVouchers={vouchersRes.data ?? []}
        devices={devicesRes.data ?? []}
      />
    </HigSettingsPane>
  );
}
