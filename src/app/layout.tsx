import type { Metadata, Viewport } from "next";
import { I18nProvider } from "@/components/i18n-provider";
import { Toast } from "@/components/ui/toast";
import { LANGUAGE_COOKIE, LANGUAGE_STORAGE_KEY } from "@/lib/i18n/config";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/translate";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return {
    title: translate(locale, "meta.title"),
    description: translate(locale, "meta.description"),
    applicationName: "iBooth Dash",
    manifest: "/site.webmanifest",
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
        { url: "/favicon.webp", type: "image/webp" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#6000ff",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getRequestLocale();

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,300&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("ibooth_dash_theme");if(t!=="dark"&&t!=="light"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.dataset.theme=t;var w=localStorage.getItem("ibooth_dash_webgl2");document.documentElement.dataset.webgl2=w==="on"?"on":"off";var l=localStorage.getItem("${LANGUAGE_STORAGE_KEY}");if(l!=="en"&&l!=="id"){l="${locale}";}document.documentElement.lang=l;document.cookie="${LANGUAGE_COOKIE}="+l+";path=/;max-age=31536000;samesite=lax";}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <I18nProvider initialLocale={locale}>
          {children}
          <Toast />
        </I18nProvider>
      </body>
    </html>
  );
}
