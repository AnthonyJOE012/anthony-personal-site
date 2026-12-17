/*
  The <html> and <body> shared by the two root layouts (English at /, Chinese at /zh/).
  Global styles (tokens, reset, the red-block link) are imported here once.
*/
import type { ReactNode } from 'react';
import type { Locale } from '@/data/projects';
import NavigationTracker from './NavigationTracker';
import { MenuProvider } from './CommandMenu';
import PointerEffects from './PointerEffects';
import '@/styles/global.css';

export default function SiteDocument({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    <html lang={locale === 'zh' ? 'zh-CN' : 'en'}>
      <body>
        <NavigationTracker />
        <PointerEffects />
        <MenuProvider locale={locale}>{children}</MenuProvider>
      </body>
    </html>
  );
}
