/*
  The <html> and <body> shared by the two root layouts (English at /, Chinese at /zh/).
  Global styles (tokens, reset, the red-block link) are imported here once.
*/
import type { ReactNode } from 'react';
import type { Locale } from '@/data/projects';
import NavigationTracker from './NavigationTracker';
import '@/styles/global.css';

export default function SiteDocument({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    // data-scroll-behavior: smooth scrolling for in-page links, but not when changing pages
    <html lang={locale === 'zh' ? 'zh-CN' : 'en'} data-scroll-behavior="smooth">
      <body>
        <NavigationTracker />
        {children}
      </body>
    </html>
  );
}
