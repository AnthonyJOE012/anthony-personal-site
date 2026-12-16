'use client';
/* Figma "language toggle": EN/中, the current language black, the other grey; opens the same page in the other language. */
import { usePathname } from 'next/navigation';
import type { Locale } from '@/data/projects';
import { switchLocalePath } from '@/i18n/ui';
import styles from './LanguageToggle.module.css';

export default function LanguageToggle({ locale, className }: { locale: Locale; className?: string }) {
  const pathname = usePathname() ?? '/';
  const other: Locale = locale === 'zh' ? 'en' : 'zh';
  return (
    // a plain link: English and Chinese have separate root layouts, so this is a full page load anyway
    <a
      className={[styles.lang, className].filter(Boolean).join(' ')}
      href={switchLocalePath(pathname, other)}
      hrefLang={other === 'zh' ? 'zh-CN' : 'en'}
    >
      <span className={locale === 'en' ? styles.on : undefined}>EN</span>/
      <span className={locale === 'zh' ? styles.on : undefined}>中</span>
      <span className="visually-hidden">{locale === 'zh' ? 'Switch to English' : '切换到中文'}</span>
    </a>
  );
}
