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

export default function HomeView({ locale }: { locale: Locale }) {
  const t = ui[locale];
  return (
    <main className={styles.home}>
      <h1 className={styles.greeting}>{t.greeting}</h1>
      <nav className={styles.menu} aria-label={t.mainMenu}>
        {menu.map((key) => (
          <Link key={key} className="link" href={localePath(locale, `/${key}/`)}>
            {t.nav[key]}
          </Link>
        ))}
      </nav>
      <div className={styles.lang}>
        <LanguageToggle locale={locale} />
      </div>
      <SiteCarousel locale={locale} />
    </main>
  );
}
