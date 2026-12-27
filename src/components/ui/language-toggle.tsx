"use client";

import { Languages } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/utils";

export function LanguageToggle({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  const nextLocale = locale === "id" ? "en" : "id";

  return (
    <button
      type="button"
      onClick={() => setLocale(nextLocale)}
      aria-label={t("common.switchLanguage")}
      title={t("common.switchLanguage")}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-1 rounded-[10px] px-2.5 text-xs font-bold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <Languages className="h-[18px] w-[18px]" aria-hidden="true" />
      <span>{locale === "id" ? "ID" : "EN"}</span>
    </button>
  );
}
