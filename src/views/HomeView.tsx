'use client';
/*
  Home (Figma index): greeting top left, menu top right, language under it,
  progress dots and the 3D carousel in the middle.
  On desktop the 1920 x 1080 frame is scaled to fit the window (width and height).
*/
import Link from 'next/link';
import { useLayoutEffect, useState, type CSSProperties } from 'react';
import LanguageToggle from '@/components/LanguageToggle';
import SiteCarousel from '@/components/carousel/SiteCarousel';
import type { Locale } from '@/data/projects';
import { localePath, ui } from '@/i18n/ui';
import styles from './home.module.css';

const menu = ['about', 'work', 'craft', 'contact'] as const;

const INTRO_KEY = 'home-intro-v1';
const INTRO_STAGGER_MS = 70;
const INTRO_DURATION_MS = 800;
const INTRO_MS = INTRO_DURATION_MS + 7 * INTRO_STAGGER_MS + 300;

/*
  Runs before the greeting is parsed on a first visit, so the masked text starts hidden
  without a frame of final page. On client-side returns to home the layout effect below
  applies the same attribute. A browser session sees this once; a reload is already done.
*/
const introBoot = `
  (() => {
    let seen = false;
    try { seen = sessionStorage.getItem('${INTRO_KEY}') === '1'; } catch {}
    if (seen || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    window.__homeIntroPending = true;
    document.documentElement.dataset.homeIntro = 'play';
  })();
`;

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
  const [introActive, setIntroActive] = useState(false);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const pending = (window as Window & { __homeIntroPending?: boolean }).__homeIntroPending === true;
    let started = pending || root.dataset.homeIntro === 'play';
    if (!started) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      try {
        if (sessionStorage.getItem(INTRO_KEY) === '1') return;
      } catch {
        // storage can be unavailable; playing the entrance is still safe
      }
      started = true;
    }
    (window as Window & { __homeIntroPending?: boolean }).__homeIntroPending = false;
    root.dataset.homeIntro = 'play';
    setIntro(true);
    setIntroActive(true);
    try {
      sessionStorage.setItem(INTRO_KEY, '1');
    } catch {
      // private mode
    }
    window.setTimeout(() => {
      setIntroActive(false);
      root.removeAttribute('data-home-intro');
    }, INTRO_MS);
  }, []);

  return (
    <main
      className={styles.home}
      data-home-intro={introActive ? 'play' : undefined}
      style={
        {
          '--intro-duration': `${INTRO_DURATION_MS}ms`,
          '--intro-stagger': `${INTRO_STAGGER_MS}ms`,
        } as CSSProperties
      }
    >
      <script dangerouslySetInnerHTML={{ __html: introBoot }} />
      <h1 className={styles.greeting}>
        {greeting.map((line, index) => (
          <span key={index} className={`${styles.greetingLine} ${styles.introMask}`}>
            <span
              className={styles.introTarget}
              style={{ '--intro-index': index } as CSSProperties}
            >
              {line}
            </span>
          </span>
        ))}
      </h1>
      <nav className={styles.menu} aria-label={t.mainMenu}>
        {menu.map((key, index) => (
          <Link
            key={key}
            className={`link ${styles.introMask}`}
            href={localePath(locale, `/${key}/`)}
            prefetch={false}
            style={{ '--intro-index': greeting.length + index } as CSSProperties}
          >
            <span className={styles.introTarget}>{t.nav[key]}</span>
          </Link>
        ))}
      </nav>
      <div
        className={`${styles.lang} ${styles.introMask}`}
        style={{ '--intro-index': greeting.length + menu.length } as CSSProperties}
      >
        <LanguageToggle locale={locale} className={styles.introTarget} />
      </div>
      <SiteCarousel locale={locale} intro={intro} />
      <script
        data-model={process.env.CAROUSEL_GZIP}
        data-studio={process.env.STUDIO_GZIP}
        dangerouslySetInnerHTML={{ __html: preloadScene }}
      />
    </main>
  );
}
