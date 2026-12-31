"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/components/i18n-provider";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { LEGAL_DOCUMENTS, LEGAL_VERSION } from "@/lib/legal";

export default function LegalAcceptPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [ready, setReady] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        router.replace("/login");
        return;
      }
      setReady(true);
    });
  }, [router]);

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!ageConfirmed || !legalAccepted) {
      setError(t("legal.mustCheck"));
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/tenant/legal-acceptance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acceptedLegalVersion: LEGAL_VERSION,
          ageConfirmed: true,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || t("legal.saveFailed"));
      }
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("legal.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  if (!ready) {
    return (
      <p className="text-sm text-muted-foreground">{t("legal.checkingSession")}</p>
    );
  }

  return (
    <form
      onSubmit={handleAccept}
      className="rounded-[20px] border border-border/80 bg-card px-5 py-6 shadow-xs sm:px-8"
    >
      <h1 className="m-0 text-[26px] font-extrabold tracking-[-0.03em] text-foreground">
        {t("legal.acceptTitle")}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {t("legal.acceptIntro")}
      </p>

      <ul className="mt-5 space-y-2 text-sm">
        {LEGAL_DOCUMENTS.map((doc) => (
          <li key={doc.slug}>
            <Link
              href={doc.href}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              {t(`legal.docs.${doc.slug}.title`)}
            </Link>
          </li>
        ))}
      </ul>

      <Checkbox
        checked={ageConfirmed}
        onCheckedChange={setAgeConfirmed}
        className="mt-5 text-sm text-foreground"
      >
        {t("legal.ageConfirm")}
      </Checkbox>

      <Checkbox
        checked={legalAccepted}
        onCheckedChange={setLegalAccepted}
        className="mt-3 text-sm text-foreground"
      >
        {t("legal.acceptAll")}
      </Checkbox>

      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}

      <Button
        type="submit"
        size="lg"
        className="mt-5 w-full"
        disabled={saving || !ageConfirmed || !legalAccepted}
      >
        {saving ? t("common.saving") : t("legal.acceptSubmit")}
      </Button>
    </form>
  );
}
