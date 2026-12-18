'use client';
/*
  Home (Figma index): greeting top left, menu top right, language under it,
  progress dots and the 3D carousel in the middle.
  On desktop the 1920 x 1080 frame is scaled to fit the window (width and height).
*/
import Link from 'next/link';
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import LanguageToggle from '@/components/LanguageToggle';
import SiteCarousel from '@/components/carousel/SiteCarousel';
import type { Locale } from '@/data/projects';
import { localePath, ui } from '@/i18n/ui';
import { INTRO_CLEANUP_MS, introMotionStyle } from '@/motion';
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
  const greeting = t.greeting.split('\n');
  const [intro, setIntro] = useState(false);
  // armed is also in the server HTML, so hydration sees the same attribute and the
  // masked text is already at its starting frame before React runs.
  const [introStage, setIntroStage] = useState<'armed' | 'play' | null>('armed');
  const introStarted = useRef(false);

  const startIntro = useCallback(() => {
    if (introStarted.current) return;
    introStarted.current = true;
    setIntroStage('play');
    window.setTimeout(() => setIntroStage(null), INTRO_CLEANUP_MS);
  }, []);

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIntroStage(null);
      return;
    }
    setIntro(true);
  }, []);

  return (
    <main
      className={styles.home}
      data-home-intro={introStage ?? undefined}
      style={introMotionStyle as CSSProperties}
    >
      <noscript
        dangerouslySetInnerHTML={{
          __html: `<style>
            main[data-home-intro] [class*="_introMask"],
            main[data-home-intro] .hc-dot[aria-current="true"] .hc-dot__label { overflow: visible; }
            main[data-home-intro] [class*="_introTarget"],
            main[data-home-intro] .hc-dot[aria-current="true"] .hc-dot__label-inner { animation: none; }
          </style>`,
        }}
      />
      <h1 className={styles.greeting}>
        <a className="link" href={localePath(locale, '/')}>
          {greeting.map((line, index) => (
            <span key={index} className={`${styles.greetingLine} ${styles.introMask}`}>
              <span className={styles.introTarget}>{line}</span>
            </span>
          ))}
        </a>
      </h1>
      <nav className={styles.menu} aria-label={t.mainMenu}>
        {menu.map((key) => (
          <Link
            key={key}
            className={`link ${styles.introMask}`}
            href={localePath(locale, `/${key}/`)}
            prefetch={false}
          >
            <span className={styles.introTarget}>{t.nav[key]}</span>
          </Link>
        ))}
      </nav>
      <div className={`${styles.lang} ${styles.introMask}`}>
        <LanguageToggle locale={locale} className={styles.introTarget} />
      </div>
      <SiteCarousel locale={locale} intro={intro} onIntroStart={startIntro} />
      <script
        data-model={process.env.CAROUSEL_GZIP}
        data-studio={process.env.STUDIO_GZIP}
        dangerouslySetInnerHTML={{ __html: preloadScene }}
      />
    </main>
  );
}
