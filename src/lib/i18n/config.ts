export const LOCALES = ["id", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "id";

export const LANGUAGE_STORAGE_KEY = "ibooth_dash_language";

export const LANGUAGE_COOKIE = "ibooth_dash_language";

export function isLocale(value: unknown): value is Locale {
  return value === "id" || value === "en";
}

export function parseLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export function localeToBcp47(locale: Locale): string {
  return locale === "id" ? "id-ID" : "en-US";
}
