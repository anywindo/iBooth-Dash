"use client";

import { useEffect, useRef, useState } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { Card, CardContent } from "@/components/ui/card";
import {
  buildDesktopCallbackUrl,
  type DesktopVerifyRequest,
} from "@/lib/desktopVerify";
import type { Locale } from "@/lib/i18n/config";
import { translate } from "@/lib/i18n/translate";

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

export function DesktopVerify({
  request,
  locale,
  theme,
}: {
  request: DesktopVerifyRequest | null;
  locale: Locale;
  theme: "light" | "dark";
}) {
  const ref = useRef<TurnstileInstance | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const t = (key: string, vars?: Record<string, string>) =>
    translate(locale, key, vars);
  const valid = request !== null && Boolean(siteKey);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = locale;
  }, [theme, locale]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-foreground">
          {t("desktopVerify.title")}
        </h1>
        <p className="mb-5 mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {t(valid ? "desktopVerify.subtitle" : "desktopVerify.invalid")}
        </p>
        {valid && (
          <Card>
            <CardContent className="space-y-3 p-5 pt-5">
              {done ? (
                <p role="status" className="text-sm text-foreground">
                  {t("desktopVerify.returning")}
                </p>
              ) : (
                <Turnstile
                  ref={ref}
                  siteKey={siteKey}
                  onSuccess={(token) => {
                    setDone(true);
                    window.location.replace(buildDesktopCallbackUrl(request, token));
                  }}
                  onExpire={() => ref.current?.reset()}
                  onError={(code) => setErrorCode(String(code))}
                  options={{
                    theme,
                    language: locale,
                    size: "flexible",
                    refreshExpired: "auto",
                  }}
                />
              )}
              {errorCode && !done && (
                <div role="alert" className="space-y-2 text-sm">
                  <p className="text-destructive">
                    {t("login.turnstileFailed", { code: errorCode })}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorCode(null);
                      ref.current?.reset();
                    }}
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {t("login.reloadCaptcha")}
                  </button>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}
