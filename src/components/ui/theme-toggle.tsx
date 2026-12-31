"use client";

import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassButtonGroupItem } from "@/components/liquid-glass/glass-button-group";
import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useT } from "@/components/i18n-provider";
import { cn } from "@/lib/utils";

export function ThemeToggle({
  className,
  grouped = false,
}: {
  className?: string;
  /** Renders as an item of the GlassButtonGroup around it. */
  grouped?: boolean;
}) {
  const t = useT();
  const [theme, setTheme] = React.useState<"light" | "dark">("light");
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    const current = document.documentElement.dataset.theme;
    if (current === "dark" || current === "light") {
      setTheme(current);
    } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      setTheme("dark");
    }
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("ibooth_dash_theme", next);
    } catch {
      // Ignore storage errors
    }
  }

  const label = {
    onClick: toggle,
    "aria-label":
      theme === "dark" ? t("common.enableLightMode") : t("common.enableDarkMode"),
    title: theme === "dark" ? t("common.lightMode") : t("common.darkMode"),
  };
  const icon = !mounted ? (
    <Moon aria-hidden="true" className="opacity-0" />
  ) : theme === "dark" ? (
    <Sun aria-hidden="true" />
  ) : (
    <Moon aria-hidden="true" />
  );

  if (grouped) {
    return (
      <GlassButtonGroupItem {...label} className={cn("!px-2.5", className)}>
        {icon}
      </GlassButtonGroupItem>
    );
  }
  return <GlassButton {...label} icon={icon} className={cn("w-10 !px-0", className)} />;
}
