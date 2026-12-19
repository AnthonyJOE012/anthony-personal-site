/* Site-wide words for <head>, and the contact links (Figma contact page). */
import type { Metadata, Viewport } from 'next';
import type { Locale } from './projects';

export const siteName = 'Anthony';

/**
  GA4 measurement ID. Keep the loader and the config on the same value; an empty
  NEXT_PUBLIC_GA_MEASUREMENT_ID can replace the default at build time.
*/
export const googleAnalyticsId =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || 'G-G8XXM03NPS';

export const description: Record<Locale, string> = {
  en: 'Anthony, a designer focused on interaction who also explores other kinds of design.',
  zh: 'Anthony，主攻交互、也在探索其他设计方向的设计师。',
};

export function siteMetadata(locale: Locale): Metadata {
  return {
    title: { default: siteName, template: `%s · ${siteName}` },
    description: description[locale],
    icons: { icon: { url: '/favicon.svg', type: 'image/svg+xml' } },
  };
}

export const siteViewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff',
};

export const email = 'anjoebrand@gmail.com';

/** Figma contact: the big word, then the small address to its right. */
export const contacts = [
  { key: 'email', label: 'email', detail: email, href: `mailto:${email}` },
  { key: 'linkedin', label: 'linkedin', detail: 'linkedin.com/in/anjoebrand →', href: 'https://www.linkedin.com/in/anjoebrand' },
  { key: 'github', label: 'github', detail: 'github.com/AnthonyJOE012 →', href: 'https://github.com/AnthonyJOE012' },
  { key: 'behance', label: 'behance', detail: 'behance.net/anjoe →', href: 'https://www.behance.net/anjoe' },
] as const;
