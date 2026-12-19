/*
  The <html> and <body> shared by the two root layouts (English at /, Chinese at /zh/).
  Global styles (tokens, reset, the red-block link) are imported here once.
*/
import type { ReactNode } from "react";
import type { Locale } from "@/data/projects";
import { googleAnalyticsId } from "@/data/site";
import NavigationTracker from "./NavigationTracker";
import { MenuProvider } from "./CommandMenu";
import PointerEffects from "./PointerEffects";
import "@/styles/global.css";
import Script from "next/script";

export default function SiteDocument({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  return (
    <html lang={locale === "zh" ? "zh-CN" : "en"}>
      <body>
        <NavigationTracker />
        <PointerEffects />
        <MenuProvider locale={locale}>{children}</MenuProvider>
        {/* Analytics is never needed for first paint; load one valid ID after the page is idle. */}
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${googleAnalyticsId}`}
          strategy="lazyOnload"
        />
        <Script id="google-analytics" strategy="lazyOnload">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${googleAnalyticsId}');
          `}
        </Script>
      </body>
    </html>
  );
}
