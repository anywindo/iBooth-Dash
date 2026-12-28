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
import { useI18n } from "@/components/i18n-provider";
import { LanguageToggle } from "@/components/ui/language-toggle";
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
  const menuButtonRef = useRef<HTMLButtonElement>(null);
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
          menuButtonRef.current?.focus();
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
      if (e.key === "Escape") {
        closeMobileMenu({ restoreFocus: true });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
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
  const isPrimaryMobileActive = MOBILE_PRIMARY_ITEMS.some((item) =>
    isNavItemActive(pathname, item)
  );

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
    <div className="flex min-h-screen flex-col bg-background">
      <header
        className={cn(
          "pointer-events-none fixed inset-x-0 top-0 z-30 transition-transform duration-200 ease-out md:pointer-events-auto md:sticky md:h-[60px] md:translate-y-0 md:border-b md:border-border md:bg-card",
          mobileHeaderHidden && "max-md:-translate-y-[120%]"
        )}
        inert={mobileHeaderHidden || undefined}
        onFocusCapture={() => setHeaderHidden(false)}
      >
        <div
          aria-hidden="true"
          className="mobile-header-fade pointer-events-none absolute inset-x-0 top-0 h-[calc(124px+env(safe-area-inset-top))] md:hidden"
        />
        <div className="relative px-3 pt-[max(10px,env(safe-area-inset-top))] md:h-full md:p-0">
          <div className="pointer-events-auto flex h-14 items-center justify-between gap-2.5 rounded-full border border-border/80 bg-card/95 px-3 shadow-[0_12px_32px_rgba(17,17,24,0.14)] backdrop-blur-xl dark:shadow-[0_12px_32px_rgba(0,0,0,0.4)] md:h-full md:rounded-none md:border-0 md:bg-transparent md:px-0 md:shadow-none md:backdrop-blur-none">
            <div className="flex h-full min-w-0 flex-1 items-center gap-2.5 md:w-[260px] md:flex-none md:shrink-0 md:gap-3 md:border-r md:border-border md:px-4">
              <Link
                href="/dashboard"
                aria-label={t("nav.overviewAria")}
                className="flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/favicon-96x96.png"
                  alt=""
                  aria-hidden="true"
                  className="h-8 w-8 rounded-[9px] object-contain md:h-[30px] md:w-[30px] md:rounded-[8px]"
                />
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

            <div className="flex shrink-0 items-center justify-between gap-3 md:min-w-0 md:flex-1 md:px-6">
              <div className="hidden min-w-0 flex-col md:flex">
                <span className="truncate text-[15px] font-extrabold leading-tight tracking-[-0.02em] text-foreground">
                  {activePageTitle}
                </span>
                <span className="truncate text-xs leading-tight text-muted-foreground">
                  {activeGroupTitle}
                </span>
              </div>

              <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-2.5">
                <div className="hidden min-w-0 items-center gap-2 md:flex">
                  {tenants.length > 1 && activeTenantId ? (
                    <div className="relative">
                      <select
                        aria-label={t("nav.selectTenant")}
                        value={selectedTenantId}
                        disabled={switching}
                        onChange={(e) => handleSwitchTenant(e.target.value)}
                        className="h-10 max-w-[240px] cursor-pointer appearance-none truncate rounded-[10px] border border-input bg-card pl-3.5 pr-9 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {tenants.map((tenant) => (
                          <option key={tenant.id} value={tenant.id}>
                            {tenant.name} ({tenant.role})
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      />
                    </div>
                  ) : (
                    <span className="truncate text-sm font-bold tracking-tight text-foreground">
                      {merchantName}
                    </span>
                  )}
                </div>
                <LanguageToggle className="h-9 md:h-10" />
                <ThemeToggle className="h-9 w-9 md:h-10 md:w-10" />
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <Sidebar className="sticky top-[60px] hidden h-[calc(100vh-60px)] w-[260px] shrink-0 overflow-y-auto border-r border-border md:flex">
          {NAV_GROUPS.map((group, idx) => (
            <SidebarGroup
              key={group.id}
              title={t(group.titleKey)}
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
                    icon={<Icon className="h-[17px] w-[17px]" />}
                  />
                );
              })}
            </SidebarGroup>
          ))}
          <div className="mt-auto border-t border-border/70 px-3 py-3">
            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-[36px] w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13.5px] font-medium text-foreground transition-colors hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              <LogOut className="h-[17px] w-[17px]" aria-hidden="true" />
              <span>{t("common.logout")}</span>
            </button>
            <div className="px-2.5 pt-2 text-[11px] leading-relaxed text-muted-foreground">
              <Link href="/legal" className="font-semibold hover:text-foreground">
                {t("common.legalDocs")}
              </Link>
              <span aria-hidden="true"> · </span>
              <Link href="/legal/privacy" className="hover:text-foreground">
                {t("common.privacyShort")}
              </Link>
            </div>
          </div>
        </Sidebar>

        <main className="min-w-0 flex-1 bg-background">
          {isFullBleedEditor ? (
            <div className="h-[100dvh] overflow-hidden pt-[calc(76px+env(safe-area-inset-top))] pb-[calc(88px+env(safe-area-inset-bottom))] md:h-[calc(100vh-60px)] md:pt-0 md:pb-0">
              {children}
            </div>
          ) : (
            <div className="min-h-[100dvh] px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-[calc(82px+env(safe-area-inset-top))] sm:px-8 sm:pt-[calc(90px+env(safe-area-inset-top))] md:min-h-[calc(100vh-60px)] md:px-8 md:py-8">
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
            className="mobile-sheet-up absolute inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] flex max-h-[min(78dvh,calc(100dvh-96px-env(safe-area-inset-top)))] flex-col overflow-hidden rounded-[22px] border border-border bg-card shadow-2xl"
          >
            <div className="mx-auto mb-1 mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border" />

            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 pb-3 pt-1">
              <div className="min-w-0 flex-1">
                {tenants.length > 1 && activeTenantId ? (
                  <div className="relative">
                    <select
                      aria-label={t("nav.selectTenant")}
                      value={selectedTenantId}
                      disabled={switching}
                      onChange={(e) => handleSwitchTenant(e.target.value)}
                      className="h-10 w-full cursor-pointer appearance-none truncate rounded-[10px] border border-input bg-background pl-3.5 pr-9 text-sm font-semibold text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {tenants.map((tenant) => (
                        <option key={tenant.id} value={tenant.id}>
                          {tenant.name} ({tenant.role})
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    />
                  </div>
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

              <div className="flex shrink-0 items-center gap-1.5">
                <div
                  role="group"
                  aria-label={t("nav.menuView")}
                  className="flex items-center rounded-full bg-secondary p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={mobileMenuView === "grid"}
                    aria-label={t("nav.gridView")}
                    onClick={() => updateMobileMenuView("grid")}
                    className={cn(
                      "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      mobileMenuView === "grid"
                        ? "bg-card text-primary shadow-sm"
                        : "text-muted-foreground"
                    )}
                  >
                    <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-pressed={mobileMenuView === "list"}
                    aria-label={t("nav.listView")}
                    onClick={() => updateMobileMenuView("list")}
                    className={cn(
                      "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      mobileMenuView === "list"
                        ? "bg-card text-primary shadow-sm"
                        : "text-muted-foreground"
                    )}
                  >
                    <List className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <button
                  ref={closeSheetButtonRef}
                  type="button"
                  aria-label={t("nav.closeMenu")}
                  onClick={() => closeMobileMenu({ restoreFocus: true })}
                  className="touch-target inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground transition-colors hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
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
                              "flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-[16px] border px-2 py-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              active
                                ? "border-[var(--accent-border)] bg-[var(--accent-bg)] text-primary"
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
                              "touch-target flex min-h-[46px] items-center justify-between gap-3 px-3.5 py-2.5 text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                              active
                                ? "bg-[var(--accent-bg)] font-semibold text-primary"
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

            <div className="shrink-0 rounded-b-[22px] border-t border-border/70 bg-card px-4 pb-3 pt-3">
              <div className="mb-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <Link href="/legal" onClick={() => closeMobileMenu()} className="font-semibold hover:text-foreground">
                  {t("common.legalDocs")}
                </Link>
                <Link href="/legal/privacy" onClick={() => closeMobileMenu()} className="hover:text-foreground">
                  {t("common.privacyShort")}
                </Link>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="touch-action-btn touch-action-danger"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{t("nav.logoutAccount")}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label={t("nav.mobileNav")}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 pb-[max(12px,env(safe-area-inset-bottom))] md:hidden"
      >
        <div
          aria-hidden="true"
          className="mobile-nav-fade pointer-events-none absolute inset-x-0 bottom-0 h-[calc(132px+env(safe-area-inset-bottom))]"
        />
        <div className="pointer-events-auto relative flex max-w-full items-center gap-1 rounded-full border border-border/80 bg-card/95 p-1.5 shadow-[0_12px_32px_rgba(17,17,24,0.18)] backdrop-blur-xl dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
          {MOBILE_PRIMARY_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "gap-1.5 bg-[var(--accent-bg)] px-3 text-primary"
                    : "w-11 text-muted-foreground hover:bg-secondary"
                )}
              >
                <Icon
                  aria-hidden="true"
                  className={cn("h-[18px] w-[18px] shrink-0", active && "stroke-[2.3]")}
                />
                <span className={cn(active ? "text-[12px] font-semibold" : "sr-only")}>
                  {t(item.labelKey)}
                </span>
              </Link>
            );
          })}
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-controls="mobile-nav-sheet"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? t("nav.closeMenu") : t("nav.moreMenu")}
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
              mobileMenuOpen || !isPrimaryMobileActive
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-foreground"
            )}
          >
            {mobileMenuOpen ? (
              <X aria-hidden="true" className="h-[18px] w-[18px]" />
            ) : (
              <LayoutGrid aria-hidden="true" className="h-[18px] w-[18px]" />
            )}
          </button>
        </div>
      </nav>
    </div>
  );
}
