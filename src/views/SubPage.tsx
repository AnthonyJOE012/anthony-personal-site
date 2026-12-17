/*
  Frame of every sub page: "< back" fixed at the top left (Figma 88, 65).
  With a sidebar (work, craft) the page splits into the sidebar on the left,
  which stays put, and the content from x 676 that scrolls. On phones the sidebar becomes
  the index at the top of the page, and "index" in the top bar scrolls back to it.
  title: the page's heading for screen readers; leave it out when the page shows its own <h1>.
*/
import type { ReactNode } from 'react';
import BackLink from '@/components/BackLink';
import SectionLink from '@/components/SectionLink';
import type { Locale } from '@/data/projects';
import { ui } from '@/i18n/ui';
import styles from './subpage.module.css';

export default function SubPage({
  locale,
  title,
  sidebar,
  className,
  children,
}: {
  locale: Locale;
  title?: string;
  sidebar?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const t = ui[locale];
  return (
    <main className={[styles.page, sidebar ? styles.split : '', className].filter(Boolean).join(' ')}>
      <BackLink locale={locale} className={styles.back} />
      {sidebar && (
        <SectionLink className={`link ${styles.indexLink}`} href="#index" lang={locale}>
          {t.index}
        </SectionLink>
      )}
      {title && <h1 className="visually-hidden">{title}</h1>}
      {sidebar}
      <div className={styles.content}>{children}</div>
    </main>
  );
}
