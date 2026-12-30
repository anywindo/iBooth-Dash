import type { Metadata } from "next";
import { parseDesktopVerifyRequest } from "@/lib/desktopVerify";
import { parseLocale } from "@/lib/i18n/config";
import { DesktopVerify } from "./desktop-verify";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DesktopVerifyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <DesktopVerify
      request={parseDesktopVerifyRequest(params.port, params.state)}
      locale={parseLocale(params.lang)}
      theme={params.theme === "dark" ? "dark" : "light"}
    />
  );
}
