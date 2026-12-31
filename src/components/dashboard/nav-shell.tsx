"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  CreditCard,
  FileText,
  Images,
  LayoutDashboard,
  LayoutGrid,
  LayoutTemplate,
  List,
  LogOut,
  Maximize2,
  MonitorSmartphone,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  ScrollText,
  Store,
  TicketPercent,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { APP_VERSION } from "@/lib/version";
import { useI18n } from "@/components/i18n-provider";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassLayer } from "@/components/liquid-glass/glass-layer";
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
} from "@/components/liquid-glass/glass-button-group";
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuGroup,
  GlassMenuLabel,
  GlassMenuRadioGroup,
  GlassMenuRadioItem,
  GlassMenuTrigger,
} from "@/components/liquid-glass/glass-menu";
import { GlassTabBar } from "@/components/liquid-glass/glass-tab-bar";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import { Button } from "@/components/ui/button";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { WebGLToggle } from "@/components/ui/webgl-toggle";
import { Select } from "@/components/ui/select";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  Sidebar,
  SidebarGroup,
  SidebarItem,
} from "@/components/ui/sidebar";

interface NavItem {
  href: string;
  labelKey: string;
  icon: LucideIcon;
  exact?: boolean;
}

type MobileMenuView = "grid" | "list";

const MENU_TAB = "menu";
const MOBILE_MENU_VIEW_KEY = "ibooth_dash_mobile_menu_view";

interface NavGroup {
  id: string;
  titleKey: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: "operational",
    titleKey: "nav.groups.operational",
    items: [
      {
        href: "/dashboard",
        labelKey: "nav.items.overview",
        icon: LayoutDashboard,
        exact: true,
      },
      {
        href: "/dashboard/transactions",
        labelKey: "nav.items.transactions",
        icon: ReceiptText,
      },
      {
        href: "/dashboard/outputs",
        labelKey: "nav.items.outputs",
        icon: Images,
      },
    ],
  },
  {
    id: "kiosk",
    titleKey: "nav.groups.kiosk",
    items: [
      {
        href: "/dashboard/devices",
        labelKey: "nav.items.devices",
        icon: MonitorSmartphone,
      },
      {
        href: "/dashboard/kiosk",
        labelKey: "nav.items.kiosk",
        icon: Maximize2,
      },
      {
        href: "/dashboard/terms",
        labelKey: "nav.items.terms",
        icon: FileText,
      },
      {
        href: "/dashboard/branding",
        labelKey: "nav.items.branding",
        icon: Palette,
      },
      {
        href: "/dashboard/templates",
        labelKey: "nav.items.templates",
        icon: LayoutTemplate,
      },
    ],
  },
  {
    id: "commerce",
    titleKey: "nav.groups.commerce",
    items: [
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
    ],
  },
  {
    id: "system",
    titleKey: "nav.groups.system",
    items: [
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
      {
        href: "/dashboard/logs",
        labelKey: "nav.items.logs",
        icon: ScrollText,
      },
    ],
  },
];

const MOBILE_PRIMARY_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    labelKey: "nav.items.overview",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/dashboard/devices",
    labelKey: "nav.items.devices",
    icon: MonitorSmartphone,
  },
  {
    href: "/dashboard/transactions",
    labelKey: "nav.items.transactions",
    icon: ReceiptText,
  },
  {
    href: "/dashboard/kiosk",
    labelKey: "nav.items.kioskShort",
    icon: Maximize2,
  },
];

function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.exact) {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export interface TenantOption {
  id: string;
  name: string;
  role: string;
}

export function DashboardNavShell({
  merchantName,
  activeTenantId,
  tenants = [],
  children,
}: {
  merchantName: string;
  activeTenantId?: string;
  tenants?: TenantOption[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();
  const isFullBleedEditor = pathname.startsWith("/dashboard/templates/editor");
  const [selectedTenantId, setSelectedTenantId] = useState(
    activeTenantId ?? ""
  );
  const [switching, setSwitching] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMenuView, setMobileMenuView] = useState<MobileMenuView>("grid");
  const [mobileHeaderHidden, setMobileHeaderHidden] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [webgl2, setWebgl2] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [pendingTab, setPendingTab] = useState<string | null>(null);

  useEffect(() => {
    setWebgl2(document.documentElement.dataset.webgl2 === "on");
    const mq = window.matchMedia("(min-width: 768px)");
    setIsDesktop(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    try {
      setSidebarCollapsed(
        localStorage.getItem("ibooth_dash_sidebar_collapsed") === "true"
      );
    } catch {
      // Ignore storage errors
    }
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("ibooth_dash_sidebar_collapsed", String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);
  const tabBarRef = useRef<HTMLElement>(null);
  const reselectRef = useRef(false);
  const closeSheetButtonRef = useRef<HTMLButtonElement>(null);
  const lastScrollYRef = useRef(0);
  const mobileHeaderHiddenRef = useRef(false);

  const setHeaderHidden = useCallback((hidden: boolean) => {
    if (mobileHeaderHiddenRef.current === hidden) return;
    mobileHeaderHiddenRef.current = hidden;
    setMobileHeaderHidden(hidden);
  }, []);

  const closeMobileMenu = useCallback(
    ({ restoreFocus = false }: { restoreFocus?: boolean } = {}) => {
      setMobileMenuOpen(false);
      if (restoreFocus) {
        requestAnimationFrame(() => {
          tabBarRef.current
            ?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
            ?.focus();
        });
      }
    },
    []
  );

  useEffect(() => {
    setSelectedTenantId(activeTenantId ?? "");
    setSwitching(false);
  }, [activeTenantId]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(MOBILE_MENU_VIEW_KEY);
      if (saved === "grid" || saved === "list") {
        setMobileMenuView(saved);
      }
    } catch {
      // Ignore storage access errors and keep the default grid view.
    }
  }, []);

  function updateMobileMenuView(next: MobileMenuView) {
    setMobileMenuView(next);
    try {
      window.localStorage.setItem(MOBILE_MENU_VIEW_KEY, next);
    } catch {
      // Ignore storage access errors; the in-memory choice still applies.
    }
  }

  useEffect(() => {
    setMobileMenuOpen(false);
    setPendingTab(null);
    setHeaderHidden(false);
    lastScrollYRef.current = window.scrollY;
  }, [pathname, setHeaderHidden]);

  useEffect(() => {
    if (mobileMenuOpen) {
      setHeaderHidden(false);
    }
  }, [mobileMenuOpen, setHeaderHidden]);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const media = window.matchMedia("(max-width: 767px)");

    function onScroll() {
      const y = Math.max(0, window.scrollY);
      const delta = y - lastScrollYRef.current;
      lastScrollYRef.current = y;

      if (!media.matches || y <= 16) {
        setHeaderHidden(false);
        return;
      }
      if (Math.abs(delta) < 8) return;
      setHeaderHidden(delta > 0);
    }

    function onMediaChange() {
      if (!media.matches) {
        setHeaderHidden(false);
      }
      lastScrollYRef.current = window.scrollY;
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    media.addEventListener("change", onMediaChange);
    return () => {
      window.removeEventListener("scroll", onScroll);
      media.removeEventListener("change", onMediaChange);
    };
  }, [setHeaderHidden]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const rafId = requestAnimationFrame(() => {
      closeSheetButtonRef.current?.focus();
    });
    function onKeyDown(e: KeyboardEvent) {
      // Escape inside an open select closes that list alone.
      if (e.key === "Escape" && !document.querySelector("[data-glass-popup][data-open]")) {
        closeMobileMenu({ restoreFocus: true });
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [mobileMenuOpen, closeMobileMenu]);

  let activePageTitle = t("nav.defaultTitle");
  let activeGroupTitle = t("nav.defaultGroup");
  for (const group of NAV_GROUPS) {
    const matched = group.items.find((item) => isNavItemActive(pathname, item));
    if (matched) {
      activePageTitle = t(matched.labelKey);
      activeGroupTitle = t(group.titleKey);
      break;
    }
  }
  const routeTab =
    MOBILE_PRIMARY_ITEMS.find((item) => isNavItemActive(pathname, item))?.href ??
    MENU_TAB;
  const activeTab = mobileMenuOpen ? MENU_TAB : (pendingTab ?? routeTab);
  const hasTenants = tenants.length > 1 && Boolean(activeTenantId);

  function selectTab(next: string) {
    if (next === MENU_TAB) {
      setMobileMenuOpen(true);
      return;
    }
    setMobileMenuOpen(false);
    if (next === routeTab) return;
    setPendingTab(next);
    router.push(next);
  }

  /** The tab bar only reports a change, so pressing the chosen Menu tab again is caught here. */
  function isMenuReselect(target: EventTarget) {
    const tab = (target as HTMLElement).closest('[role="tab"]');
    return (
      activeTab === MENU_TAB &&
      tab !== null &&
      tab.getAttribute("aria-selected") === "true"
    );
  }

  function toggleMobileMenu() {
    if (mobileMenuOpen) closeMobileMenu();
    else setMobileMenuOpen(true);
  }

  async function handleSwitchTenant(nextTenantId: string) {
    if (!nextTenantId || nextTenantId === selectedTenantId) return;
    const prev = selectedTenantId;
    setSelectedTenantId(nextTenantId);
    setSwitching(true);
    try {
      const res = await fetch("/api/tenant/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId: nextTenantId }),
      });
      if (!res.ok) {
        setSelectedTenantId(prev);
        setSwitching(false);
        return;
      }
      router.refresh();
    } catch {
      setSelectedTenantId(prev);
      setSwitching(false);
    }
  }

  async function handleLogout() {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut({ scope: "local" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div
      className={cn(
        "flex flex-col bg-background",
        isFullBleedEditor ? "h-dvh overflow-hidden md:h-screen" : "min-h-screen"
      )}
    >
      <a
        href="#dashboard-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg focus:outline-hidden focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>
      <header
        className={cn(
          "pointer-events-none fixed inset-x-0 top-0 z-30 transition-transform duration-200 ease-out md:pointer-events-auto md:sticky md:translate-y-0",
          webgl2
            ? "md:h-[72px] md:bg-transparent"
            : "md:h-[60px] md:border-b md:border-border md:bg-card",
          mobileHeaderHidden && "max-md:translate-y-[-120%]"
        )}
        inert={mobileHeaderHidden || undefined}
        onFocusCapture={() => setHeaderHidden(false)}
      >
        <div
          aria-hidden="true"
          className="mobile-header-fade pointer-events-none absolute inset-x-0 top-0 h-[calc(124px+env(safe-area-inset-top))] md:hidden"
        />
        <div
          className={cn(
            "relative px-3 pt-[max(10px,env(safe-area-inset-top))] md:h-full",
            webgl2 ? "md:px-3 md:pt-3" : "md:p-0"
          )}
        >
          <div
            data-glass-host={webgl2 && !isDesktop ? "" : undefined}
            className={cn(
              "pointer-events-auto flex h-14 items-center justify-between gap-2.5 rounded-full border border-border/80 bg-card/95 pl-3 pr-2 shadow-[0_12px_32px_rgba(17,17,24,0.14)] backdrop-blur-xl dark:shadow-[0_12px_32px_rgba(0,0,0,0.4)]",
              webgl2
                ? "md:h-[60px] md:gap-3 md:rounded-none md:border-0 md:bg-transparent md:px-0 md:shadow-none md:backdrop-blur-none"
                : "md:h-full md:rounded-none md:border-0 md:bg-transparent md:px-0 md:shadow-none md:backdrop-blur-none"
            )}
          >
            {webgl2 && !isDesktop && (
              <GlassLayer
                surface="frosted"
                look={{ amount: 1, color: "#ffffff70", adaptive: true }}
                swell={false}
              />
            )}
            <div
              data-glass-host={webgl2 && isDesktop ? "" : undefined}
              className={cn(
                "flex h-full min-w-0 flex-1 items-center gap-2.5 md:flex-none md:shrink-0 md:transition-[width] md:duration-200 md:ease-out",
                webgl2
                  ? "md:rounded-[24px]"
                  : "md:border-r md:border-border",
                sidebarCollapsed
                  ? "md:w-[72px] md:justify-center md:px-0"
                  : "md:w-[260px] md:gap-3 md:px-4"
              )}
            >
              {webgl2 && isDesktop && (
                <GlassLayer
                  surface="frosted"
                  look={{ amount: 1, color: "#ffffff70", adaptive: true }}
                  swell={false}
                />
              )}
              <Link
                href="/dashboard"
                aria-label={t("nav.overviewAria")}
                className="flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/favicon-96x96.png"
                  alt=""
                  aria-hidden="true"
                  className="h-8 w-8 rounded-[9px] object-contain md:h-[30px] md:w-[30px] md:rounded-[8px]"
                />
                {!sidebarCollapsed && (
                  <span className="hidden items-center md:inline-flex">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/ibootlogo-cb.png"
                      alt="iBooth"
                      className="h-6 w-auto dark:hidden"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/ibootlogo-w.png"
                      alt="iBooth"
                      className="hidden h-6 w-auto dark:block"
                    />
                  </span>
                )}
              </Link>

              <div className="flex min-w-0 flex-col md:hidden">
                <span className="truncate text-[15px] font-extrabold leading-tight tracking-[-0.02em] text-foreground">
                  {activePageTitle}
                </span>
                <span className="truncate text-[11.5px] font-medium leading-tight text-muted-foreground">
                  {merchantName}
                </span>
              </div>
            </div>

            <div
              data-glass-host={webgl2 && isDesktop ? "" : undefined}
              className={cn(
                "flex shrink-0 items-center justify-between gap-3 md:h-full md:min-w-0 md:flex-1",
                webgl2 ? "md:rounded-[24px] md:pl-3 md:pr-3" : "md:pl-3 md:pr-6"
              )}
            >
              {webgl2 && isDesktop && (
                <GlassLayer
                  surface="frosted"
                  look={{ amount: 1, color: "#ffffff70", adaptive: true }}
                  swell={false}
                />
              )}
              <div className="hidden min-w-0 items-center gap-3 md:flex">
                <GlassButton
                  size="md"
                  onClick={toggleSidebar}
                  aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                  title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                  icon={sidebarCollapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
                  className="w-10 shrink-0 !px-0"
                />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-[15px] font-extrabold leading-tight tracking-[-0.02em] text-foreground">
                    {activePageTitle}
                  </span>
                  <span className="truncate text-xs leading-tight text-muted-foreground">
                    {activeGroupTitle}
                  </span>
                </div>
              </div>

              <div className="ml-auto flex shrink-0 items-center gap-2.5">
                {!hasTenants && (
                  <span className="hidden truncate text-sm font-bold tracking-tight text-foreground md:inline">
                    {merchantName}
                  </span>
                )}
                {hasTenants && (
                  <GlassMenu opening="stretch">
                    <GlassButtonGroup aria-label={t("nav.selectTenant")} className="max-md:!hidden">
                      <GlassMenuTrigger asChild>
                        <GlassButtonGroupItem
                          aria-label={t("nav.selectTenant")}
                          disabled={switching}
                        >
                          <span className="max-w-[200px] truncate">{merchantName}</span>
                          <ChevronDown aria-hidden="true" />
                        </GlassButtonGroupItem>
                      </GlassMenuTrigger>
                    </GlassButtonGroup>
                    <GlassMenuContent align="end" className="text-foreground">
                      <GlassMenuGroup>
                        <GlassMenuLabel>{t("nav.selectTenant")}</GlassMenuLabel>
                        <GlassMenuRadioGroup
                          value={selectedTenantId}
                          onValueChange={(next) => {
                            if (next) handleSwitchTenant(next);
                          }}
                        >
                          {tenants.map((tenant) => (
                            <GlassMenuRadioItem key={tenant.id} value={tenant.id}>
                              {tenant.name} ({tenant.role})
                            </GlassMenuRadioItem>
                          ))}
                        </GlassMenuRadioGroup>
                      </GlassMenuGroup>
                    </GlassMenuContent>
                  </GlassMenu>
                )}
                <GlassButtonGroup aria-label={t("common.preferences")}>
                  <WebGLToggle grouped />
                  <LanguageToggle grouped />
                  <ThemeToggle grouped />
                </GlassButtonGroup>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <Sidebar
          glass
          aria-label="Primary navigation"
          className={cn(
            "hidden shrink-0 transition-[width] duration-200 ease-out md:flex",
            sidebarCollapsed ? "w-[72px]" : "w-[260px]"
          )}
        >
          {NAV_GROUPS.map((group, idx) => (
            <SidebarGroup
              key={group.id}
              title={t(group.titleKey)}
              collapsed={sidebarCollapsed}
              className={idx === NAV_GROUPS.length - 1 ? "flex-1" : undefined}
            >
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <SidebarItem
                    key={item.href}
                    href={item.href}
                    title={t(item.labelKey)}
                    active={isNavItemActive(pathname, item)}
                    collapsed={sidebarCollapsed}
                    icon={<Icon className="h-[17px] w-[17px]" />}
                  />
                );
              })}
            </SidebarGroup>
          ))}
          <div
            className={cn(
              "mt-auto border-t border-border/70 py-3",
              sidebarCollapsed ? "flex flex-col items-center px-2" : "px-3"
            )}
          >
            <Button
              variant="outline"
              onClick={handleLogout}
              title={sidebarCollapsed ? t("common.logout") : undefined}
              aria-label={sidebarCollapsed ? t("common.logout") : undefined}
              className={sidebarCollapsed ? "h-11 w-11 !px-0" : "w-full"}
            >
              <LogOut aria-hidden="true" />
              {!sidebarCollapsed && t("common.logout")}
            </Button>
            {sidebarCollapsed ? (
              <span
                title={t("common.appVersion", { version: APP_VERSION })}
                aria-label={t("common.appVersion", { version: APP_VERSION })}
                className="pt-2 font-mono text-[10px] leading-none tabular-nums text-muted-foreground/80"
              >
                v{APP_VERSION}
              </span>
            ) : (
              <div className="flex items-center justify-between gap-2 px-2.5 pt-2 text-[11px] leading-relaxed text-muted-foreground">
                <div className="min-w-0 truncate">
                  <Link href="/legal" className="font-semibold hover:text-foreground">
                    {t("common.legalDocs")}
                  </Link>
                  <span aria-hidden="true"> · </span>
                  <Link href="/legal/privacy" className="hover:text-foreground">
                    {t("common.privacyShort")}
                  </Link>
                </div>
                <span
                  title={t("common.appVersion", { version: APP_VERSION })}
                  aria-label={t("common.appVersion", { version: APP_VERSION })}
                  className="shrink-0 font-mono text-[10.5px] tabular-nums text-muted-foreground/80"
                >
                  v{APP_VERSION}
                </span>
              </div>
            )}
          </div>
        </Sidebar>

        <main
          id="dashboard-main-content"
          tabIndex={-1}
          className={cn(
            "min-w-0 flex-1 focus:outline-hidden",
            // Glass canvases reach past their controls and would widen the page on a phone.
            isFullBleedEditor ? "bg-background" : "glass-backdrop overflow-x-clip"
          )}
        >
          {isFullBleedEditor ? (
            webgl2 ? (
              <div className="h-dvh overflow-hidden pt-[calc(76px+env(safe-area-inset-top))] pb-[calc(86px+env(safe-area-inset-bottom))] md:h-[calc(100vh-72px)] md:p-3">
                <GlassCard className="h-full w-full rounded-[24px]">
                  <div className="h-full w-full overflow-hidden rounded-[24px]">
                    {children}
                  </div>
                </GlassCard>
              </div>
            ) : (
              <div className="h-dvh overflow-hidden pt-[calc(76px+env(safe-area-inset-top))] pb-[calc(86px+env(safe-area-inset-bottom))] md:h-[calc(100vh-60px)] md:pt-0 md:pb-0">
                {children}
              </div>
            )
          ) : (
            <div className="min-h-dvh px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-[calc(82px+env(safe-area-inset-top))] sm:px-8 sm:pt-[calc(90px+env(safe-area-inset-top))] md:min-h-[calc(100vh-60px)] md:px-8 md:py-8">
              <div className="mx-auto max-w-5xl">{children}</div>
            </div>
          )}
        </main>
      </div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            aria-hidden="true"
            onClick={() => closeMobileMenu({ restoreFocus: true })}
            className="mobile-backdrop-in absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />
          <div
            id="mobile-nav-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={t("nav.mobileMenu")}
            className="mobile-sheet-up absolute inset-x-3 bottom-[calc(88px+env(safe-area-inset-bottom))] flex max-h-[min(78dvh,calc(100dvh-96px-env(safe-area-inset-top)))] flex-col overflow-hidden rounded-[28px] border border-border bg-card shadow-2xl"
          >
            <div className="mx-auto mb-1 mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border" />

            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 pb-3 pt-1">
              <div className="min-w-0 flex-1">
                {hasTenants ? (
                  <Select
                    aria-label={t("nav.selectTenant")}
                    value={selectedTenantId}
                    disabled={switching}
                    onChange={(e) => handleSwitchTenant(e.target.value)}
                  >
                    {tenants.map((tenant) => (
                      <option key={tenant.id} value={tenant.id}>
                        {tenant.name} ({tenant.role})
                      </option>
                    ))}
                  </Select>
                ) : (
                  <div className="flex flex-col">
                    <span className="truncate text-[15px] font-bold leading-tight text-foreground">
                      {merchantName}
                    </span>
                    <span className="text-xs leading-tight text-muted-foreground">
                      {t("nav.mobileMenuTitle")}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <GlassTabs<MobileMenuView>
                  aria-label={t("nav.menuView")}
                  value={mobileMenuView}
                  onValueChange={updateMobileMenuView}
                  options={[
                    { value: "grid", label: "", icon: <LayoutGrid aria-hidden="true" />, "aria-label": t("nav.gridView") },
                    { value: "list", label: "", icon: <List aria-hidden="true" />, "aria-label": t("nav.listView") },
                  ]}
                />
                <GlassButton
                  ref={closeSheetButtonRef}
                  aria-label={t("nav.closeMenu")}
                  onClick={() => closeMobileMenu({ restoreFocus: true })}
                  icon={<X aria-hidden="true" />}
                  className="h-11 w-11 !px-0"
                />
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
              {NAV_GROUPS.map((group) => (
                <section key={group.id}>
                  <h2 className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    {t(group.titleKey)}
                  </h2>
                  {mobileMenuView === "grid" ? (
                    <div className="grid grid-cols-3 gap-2">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = isNavItemActive(pathname, item);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            onClick={() => closeMobileMenu()}
                            className={cn(
                              "flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-[16px] border px-2 py-3 text-center transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                              active
                                ? "border-(--accent-border) bg-(--accent-bg) text-primary"
                                : "border-border/80 bg-background/60 text-foreground active:bg-secondary"
                            )}
                          >
                            <span
                              className={cn(
                                "flex h-9 w-9 items-center justify-center rounded-full",
                                active
                                  ? "bg-card text-primary"
                                  : "bg-secondary text-muted-foreground"
                              )}
                            >
                              <Icon
                                aria-hidden="true"
                                className={cn(
                                  "h-[18px] w-[18px]",
                                  active && "stroke-[2.3]"
                                )}
                              />
                            </span>
                            <span
                              className={cn(
                                "line-clamp-2 text-[11.5px] leading-tight",
                                active ? "font-semibold" : "font-medium"
                              )}
                            >
                              {t(item.labelKey)}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="divide-y divide-border/60 overflow-hidden rounded-[14px] border border-border/80 bg-background/60">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = isNavItemActive(pathname, item);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            onClick={() => closeMobileMenu()}
                            className={cn(
                              "touch-target flex min-h-[46px] items-center justify-between gap-3 px-3.5 py-2.5 text-[14px] transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                              active
                                ? "bg-(--accent-bg) font-semibold text-primary"
                                : "font-medium text-foreground active:bg-secondary"
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <Icon
                                aria-hidden="true"
                                className={cn(
                                  "h-[18px] w-[18px] shrink-0",
                                  active
                                    ? "text-primary"
                                    : "text-muted-foreground"
                                )}
                              />
                              <span className="truncate">{t(item.labelKey)}</span>
                            </span>
                            {active ? (
                              <span
                                aria-hidden="true"
                                className="h-2 w-2 shrink-0 rounded-full bg-primary"
                              />
                            ) : (
                              <ChevronRight
                                aria-hidden="true"
                                className="h-4 w-4 shrink-0 text-muted-foreground/60"
                              />
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </section>
              ))}
            </div>

            <div className="shrink-0 rounded-b-[28px] border-t border-border/70 bg-card px-4 pb-3 pt-3">
              <div className="mb-1 flex items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <Link
                    href="/legal"
                    onClick={() => closeMobileMenu()}
                    className="inline-flex min-h-[44px] items-center rounded-md font-semibold hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {t("common.legalDocs")}
                  </Link>
                  <Link
                    href="/legal/privacy"
                    onClick={() => closeMobileMenu()}
                    className="inline-flex min-h-[44px] items-center rounded-md hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {t("common.privacyShort")}
                  </Link>
                </div>
                <span
                  title={t("common.appVersion", { version: APP_VERSION })}
                  aria-label={t("common.appVersion", { version: APP_VERSION })}
                  className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground/80"
                >
                  v{APP_VERSION}
                </span>
              </div>
              <Button
                variant="dangerOutline"
                size="lg"
                onClick={handleLogout}
                className="w-full"
              >
                <LogOut aria-hidden="true" />
                {t("nav.logoutAccount")}
              </Button>
            </div>
          </div>
        </div>
      )}

      <nav
        ref={tabBarRef}
        aria-label={t("nav.mobileNav")}
        onPointerDownCapture={(e) => {
          reselectRef.current = isMenuReselect(e.target);
        }}
        onClickCapture={(e) => {
          // The bar picks a new tab with a click of its own before the browser's click arrives,
          // so a pointer's press counts only if Menu was already chosen when it went down.
          if (!e.nativeEvent.isTrusted) return;
          const again = e.detail === 0 || reselectRef.current;
          reselectRef.current = false;
          if (again && isMenuReselect(e.target)) toggleMobileMenu();
        }}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 pb-[max(12px,env(safe-area-inset-bottom))] md:hidden"
      >
        <div
          aria-hidden="true"
          className="mobile-nav-fade pointer-events-none absolute inset-x-0 bottom-0 h-[calc(132px+env(safe-area-inset-bottom))]"
        />
        <GlassTabBar
          aria-label={t("nav.mobileNav")}
          value={activeTab}
          onValueChange={selectTab}
          className="pointer-events-auto relative"
          items={[
            ...MOBILE_PRIMARY_ITEMS.map(({ href, labelKey, icon: Icon }) => ({
              value: href,
              label: t(labelKey),
              icon: <Icon strokeWidth={1.75} />,
            })),
            {
              value: MENU_TAB,
              label: t("nav.menu"),
              icon: mobileMenuOpen ? (
                <X strokeWidth={1.75} />
              ) : (
                <LayoutGrid strokeWidth={1.75} />
              ),
            },
          ]}
        />
      </nav>
    </div>
  );
}
