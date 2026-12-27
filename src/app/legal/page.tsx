import type { Metadata } from "next";
import Link from "next/link";
import { getServerTranslator } from "@/lib/i18n/server";
import { LEGAL_DOCUMENTS } from "@/lib/legal";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslator();
  return {
    title: t("legal.metaTitle"),
    description: t("legal.metaDescription"),
  };
}

export default async function LegalIndexPage() {
  const { t } = await getServerTranslator();

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.03em] text-foreground">
          {t("legal.indexTitle")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t("legal.indexIntro", { date: t("legal.effectiveDate") })}
        </p>
      </div>
      <div className="flex flex-col gap-3">
        {LEGAL_DOCUMENTS.map((doc) => (
          <Link
            key={doc.slug}
            href={doc.href}
            className="rounded-[16px] border border-border/80 bg-card px-4 py-4 transition-colors hover:border-primary/40"
          >
            <p className="m-0 text-sm font-bold text-foreground">
              {t(`legal.docs.${doc.slug}.title`)}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t(`legal.docs.${doc.slug}.summary`)}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
