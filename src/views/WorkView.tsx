/*
  Figma work: the sidebar is the index of this page (click scrolls to the block);
  a block's cover (image, video, or the coming-soon placeholder) opens the project page.
*/
import Link from 'next/link';
import { others, projectHref, projects, type Locale } from '@/data/projects';
import { ui } from '@/i18n/ui';
import ProjectCover from './ProjectCover';
import Sidebar from './Sidebar';
import SubPage from './SubPage';
import { workSidebar } from './workSidebar';
import styles from './subpage.module.css';

export default function WorkView({ locale }: { locale: Locale }) {
  const t = ui[locale];
  const listed = projects.filter((p) => p.slug);
  const extra = others.filter((o) => o.ready);
  return (
    <SubPage locale={locale} title={t.nav.work} sidebar={<Sidebar label={t.projects} groups={workSidebar(locale)} />}>
      <div className={styles.blocks}>
        {listed.map((p) => (
          <section key={p.num} id={`p${p.num}`} className={styles.block}>
            <Link className={styles.stage} href={projectHref(p, locale)} aria-label={p.title[locale]}>
              {p.cover ? <ProjectCover cover={p.cover} /> : t.soon}
            </Link>
            <h2 className={styles.title}>{p.title[locale]}</h2>
          </section>
        ))}
        {extra.map((o) => (
          <section key={o.key} id={o.key} className={styles.block}>
            <div className={styles.stage}>{o.cover ? <ProjectCover cover={o.cover} /> : t.soon}</div>
            <h2 className={styles.title}>{o.title[locale]}</h2>
          </section>
        ))}
      </div>
    </SubPage>
  );
}
