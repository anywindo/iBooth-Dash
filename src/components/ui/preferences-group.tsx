"use client";

import { useT } from "@/components/i18n-provider";
import { GlassButtonGroup } from "@/components/liquid-glass/glass-button-group";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { ThemeToggle } from "@/components/ui/theme-toggle";

/** Language and theme, side by side in one body of glass. */
export function PreferencesGroup({ className }: { className?: string }) {
  const t = useT();
  return (
    <GlassButtonGroup aria-label={t("common.preferences")} className={className}>
      <LanguageToggle grouped />
      <ThemeToggle grouped />
    </GlassButtonGroup>
  );
}
