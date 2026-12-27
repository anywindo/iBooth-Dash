import { cookies } from "next/headers";
import {
  LANGUAGE_COOKIE,
  parseLocale,
  type Locale,
} from "@/lib/i18n/config";
import { translate } from "@/lib/i18n/translate";

export async function getRequestLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  return parseLocale(cookieStore.get(LANGUAGE_COOKIE)?.value);
}

export async function getServerTranslator() {
  const locale = await getRequestLocale();
  return {
    locale,
    t: (key: string, vars?: Record<string, string | number>) =>
      translate(locale, key, vars),
  };
}
