/*
  Frame of every sub page: "< back" fixed at the top left (Figma 88, 65).
  With a sidebar (work, craft, project pages) the page splits into the sidebar on the left,
  which stays put, and the content from x 676 that scrolls. On phones the sidebar becomes
  the index at the top of the page, and "index" in the top bar scrolls back to it.
*/
import type { ReactNode } from 'react';
import BackLink from '@/components/BackLink';
import type { Locale } from '@/data/projects';
import styles from './subpage.module.css';

export default function SubPage({
  locale,
  title,
  sidebar,
  className,
  children,
}: {
  locale: Locale;
  title: string;
  sidebar?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <main className={[styles.page, sidebar ? styles.split : '', className].filter(Boolean).join(' ')}>
      <BackLink locale={locale} className={styles.back} />
      {sidebar && (
        <a className={`link ${styles.indexLink}`} href="#index">
          index
        </a>
      )}
      <h1 className="visually-hidden">{title}</h1>
      {sidebar}
      <div className={styles.content}>{children}</div>
    </main>
  );
}
