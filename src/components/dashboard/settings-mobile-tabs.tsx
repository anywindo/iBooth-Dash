"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CreditCard,
  Store,
  TicketPercent,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useT } from "@/components/i18n-provider";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";

const SETTINGS_TABS: Array<{
  href: string;
  labelKey: string;
  icon: LucideIcon;
  exact?: boolean;
}> = [
  {
    href: "/dashboard/settings",
    labelKey: "nav.items.merchant",
    icon: Store,
    exact: true,
  },
  {
    href: "/dashboard/settings/payment",
    labelKey: "nav.items.payment",
    icon: CreditCard,
  },
  {
    href: "/dashboard/settings/vouchers",
    labelKey: "nav.items.vouchers",
    icon: TicketPercent,
  },
  {
    href: "/dashboard/settings/alerts",
    labelKey: "nav.items.alerts",
    icon: Bell,
  },
  {
    href: "/dashboard/settings/team",
    labelKey: "nav.items.team",
    icon: Users,
  },
];

export function SettingsMobileTabs() {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const navRef = useRef<HTMLElement>(null);
  const active =
    SETTINGS_TABS.find((tab) =>
      tab.exact
        ? pathname === tab.href
        : pathname === tab.href || pathname.startsWith(`${tab.href}/`)
    )?.href ?? SETTINGS_TABS[0].href;

  useEffect(() => {
    navRef.current
      ?.querySelector('[aria-selected="true"], [aria-checked="true"], [data-selected], [data-checked]')
      ?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [active]);

  return (
    <nav
      ref={navRef}
      aria-label={t("nav.settingsSubmenu")}
      className="no-scrollbar -mx-4 mb-4 overflow-x-auto px-4 py-1 md:hidden"
    >
      <GlassTabs
        aria-label={t("nav.settingsSubmenu")}
        value={active}
        onValueChange={(href) => router.push(href)}
        options={SETTINGS_TABS.map(({ href, labelKey, icon: Icon }) => ({
          value: href,
          label: t(labelKey),
          icon: <Icon aria-hidden="true" />,
        }))}
      />
    </nav>
  );
}
