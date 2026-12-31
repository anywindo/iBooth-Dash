"use client";

import { Languages } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassButtonGroupItem } from "@/components/liquid-glass/glass-button-group";

export function LanguageToggle({
  className,
  grouped = false,
}: {
  className?: string;
  /** Renders as an item of the GlassButtonGroup around it. */
  grouped?: boolean;
}) {
  const { locale, setLocale, t } = useI18n();
  const nextLocale = locale === "id" ? "en" : "id";
  const code = locale === "id" ? "ID" : "EN";
  const props = {
    onClick: () => setLocale(nextLocale),
    "aria-label": t("common.switchLanguage"),
    title: t("common.switchLanguage"),
    className,
  };

  if (grouped) {
    return (
      <GlassButtonGroupItem {...props}>
        <Languages aria-hidden="true" />
        {code}
      </GlassButtonGroupItem>
    );
  }
  return (
    <GlassButton {...props} icon={<Languages aria-hidden="true" />} iconPosition="start">
      {code}
    </GlassButton>
  );
}
