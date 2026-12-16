/*
  Figma work: the sidebar is the index of this page (click scrolls to the block);
  a block's image opens the project page.
*/
import Link from 'next/link';
import { others, projectHref, projects, type Locale } from '@/data/projects';
import { ui } from '@/i18n/ui';
import Sidebar from './Sidebar';
import SubPage from './SubPage';
import { workSidebar } from './workSidebar';
import styles from './subpage.module.css';

const intro = {
  en: 'Work collects seven projects. The first three are about working alongside AI agents.',
  zh: '这里收了七个项目，前三个讲的是怎么和 AI agent 一起工作。',
};

export default function WorkView({ locale }: { locale: Locale }) {
  const t = ui[locale];
  const listed = projects.filter((p) => p.slug);
  const extra = others.filter((o) => o.ready);
  return (
    <SubPage
      locale={locale}
      title={t.nav.work}
      sidebar={<Sidebar label={t.projects} groups={workSidebar(locale, { page: 'work' })} />}
    >
      <div className={styles.blocks}>
        <p>{intro[locale]}</p>
        {listed.map((p) => (
          <section key={p.num} id={`p${p.num}`} className={styles.block}>
            <Link className={styles.stage} href={projectHref(p, locale)} aria-label={p.title[locale]}>
              {t.media}
            </Link>
            <h2>{p.title[locale]}</h2>
          </section>
        ))}
        {extra.map((o) => (
          <section key={o.key} id={o.key} className={styles.block}>
            <div className={styles.stage}>{t.media}</div>
            <h2>{o.title[locale]}</h2>
          </section>
        ))}
      </div>
    </SubPage>
  );
}
