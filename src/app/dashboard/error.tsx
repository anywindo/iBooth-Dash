"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { useT } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useT();

  return (
    <div className="flex min-h-[50vh] items-center justify-center py-10">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-destructive/10 text-destructive">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <CardTitle className="text-lg">{t("error.title")}</CardTitle>
          <CardDescription>
            {error.message || t("error.fallback")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            {t("common.retry")}
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">{t("error.backOverview")}</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
