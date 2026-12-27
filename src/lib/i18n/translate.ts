import en from "@/locales/en.json";
import id from "@/locales/id.json";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/config";

export type Messages = typeof id;

type NestedValue = string | { [key: string]: NestedValue };

function lookup(messages: NestedValue, key: string): string | undefined {
  const parts = key.split(".");
  let current: NestedValue | undefined = messages;
  for (const part of parts) {
    if (!current || typeof current === "string") return undefined;
    current = current[part];
  }
  return typeof current === "string" ? current : undefined;
}

export function getMessages(locale: Locale): Messages {
  return locale === "en" ? en : id;
}

export function translate(
  locale: Locale,
  key: string,
  vars?: Record<string, string | number>
): string {
  const primary = lookup(getMessages(locale) as NestedValue, key);
  const fallback =
    locale === DEFAULT_LOCALE
      ? undefined
      : lookup(getMessages(DEFAULT_LOCALE) as NestedValue, key);
  let text = primary ?? fallback ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{{${name}}}`, String(value));
    }
  }
  return text;
}
