import { redirect } from "next/navigation";
import { getServerTranslator } from "@/lib/i18n/server";
import { getDashboardContext } from "@/lib/dashboardAuth";
import { AlertSettingsForm } from "@/components/dashboard/settings-forms";
import {
  HigSettingsHeader,
  HigSettingsPane,
} from "@/components/ui/hig-settings";

export const dynamic = "force-dynamic";

export default async function SettingsAlertsPage() {
  const ctx = await getDashboardContext({ autoProvision: true });
  if (!ctx) redirect("/login");
  const { t } = await getServerTranslator();

  return (
    <HigSettingsPane>
      <HigSettingsHeader
        title={t("pages.alertsTitle")}
        subtitle={t("pages.alertsSubtitle")}
      />

      <AlertSettingsForm
        key={`alerts-${ctx.tenant.id}`}
        initialTenant={ctx.tenant}
      />
    </HigSettingsPane>
  );
}
