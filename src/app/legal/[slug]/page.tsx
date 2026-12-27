import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalDocumentView } from "@/components/legal/legal-document-view";
import { getLegalDocument } from "@/content/legal-documents";
import { getRequestLocale, getServerTranslator } from "@/lib/i18n/server";
import { LEGAL_DOCUMENTS, isLegalDocumentSlug } from "@/lib/legal";

export function generateStaticParams() {
  return LEGAL_DOCUMENTS.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { t, locale } = await getServerTranslator();
  if (!isLegalDocumentSlug(slug)) {
    return { title: t("legal.notFoundTitle") };
  }
  const document = getLegalDocument(slug, locale);
  return {
    title: `${document.title} — iBooth Dash`,
    description: document.description,
  };
}

export default async function LegalDocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isLegalDocumentSlug(slug)) notFound();
  const locale = await getRequestLocale();
  return <LegalDocumentView document={getLegalDocument(slug, locale)} />;
}
