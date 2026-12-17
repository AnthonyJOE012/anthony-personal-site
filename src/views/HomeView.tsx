/*
  Home (Figma index): greeting top left, menu top right, language under it,
  progress dots and the 3D carousel in the middle.
  On desktop the 1920 x 1080 frame is scaled to fit the window (width and height).
*/
import Link from 'next/link';
import LanguageToggle from '@/components/LanguageToggle';
import SiteCarousel from '@/components/carousel/SiteCarousel';
import type { Locale } from '@/data/projects';
import { localePath, ui } from '@/i18n/ui';
import styles from './home.module.css';

const menu = ['about', 'work', 'craft', 'contact'] as const;

// Start both transfers from the initial HTML, before React and Three.js run.
// A static preload link cannot check the browser's Save-Data preference.
const preloadScene = `
  if (window.WebGL2RenderingContext && window.DecompressionStream &&
      !navigator.connection?.saveData && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const { model, studio } = document.currentScript.dataset;
    for (const url of [model, studio]) {
      if (!url) continue;
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'fetch';
      link.crossOrigin = 'anonymous';
      link.href = url;
      document.head.appendChild(link);
    }
  }
`;

export default function HomeView({ locale }: { locale: Locale }) {
  const t = ui[locale];
  return (
    <main className={styles.home}>
      <h1 className={styles.greeting}>{t.greeting}</h1>
      <nav className={styles.menu} aria-label={t.mainMenu}>
        {menu.map((key) => (
          <Link key={key} className="link" href={localePath(locale, `/${key}/`)} prefetch={false}>
            {t.nav[key]}
          </Link>
        ))}
      </nav>
      <div className={styles.lang}>
        <LanguageToggle locale={locale} />
      </div>
      <SiteCarousel locale={locale} />
      <script
        data-model={process.env.CAROUSEL_GZIP}
        data-studio={process.env.STUDIO_GZIP}
        dangerouslySetInnerHTML={{ __html: preloadScene }}
      />
    </main>
  );
}
