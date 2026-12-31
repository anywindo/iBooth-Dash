"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/components/i18n-provider";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PreferencesGroup } from "@/components/ui/preferences-group";
import { ControlRow } from "@/components/ui/glass-context";
import { showToast } from "@/components/ui/toast";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (password.length < 6) {
      const msg = t("reset.minLength");
      showToast(msg, "error");
      return;
    }
    if (password !== confirmPassword) {
      const msg = t("reset.mismatch");
      showToast(msg, "error");
      return;
    }

    setLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) throw updateErr;

      const okMsg = t("reset.success");
      showToast(okMsg, "success");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("reset.failed");
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center glass-backdrop px-4 py-10">
      <div className="absolute right-4 top-4 flex items-center gap-1 sm:right-8 sm:top-6">
        <PreferencesGroup />
      </div>

      <div className="w-full max-w-md">
        <div className="mb-5">
          <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-foreground">
            {t("reset.title")}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {t("reset.subtitle")}
          </p>
        </div>

        <Card>
          <CardHeader className="sr-only">
            <CardTitle>{t("reset.title")}</CardTitle>
            <CardDescription>{t("reset.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="p-5 pt-5">
            <ControlRow size="lg">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="newPassword">{t("reset.newPassword")}</Label>
                <Input
                  id="newPassword"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder={t("reset.passwordPlaceholder")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">
                  {t("reset.confirmPassword")}
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder={t("reset.confirmPlaceholder")}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? t("reset.saving") : t("reset.save")}
              </Button>
            </form>
            </ControlRow>

            <div className="mt-4 text-center text-xs text-muted-foreground">
              <Link
                href="/login"
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                {t("reset.backToLogin")}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
