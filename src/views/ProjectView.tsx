/* Figma work / 01–03: the work sidebar (current project marked) and the project's own page. */
import { notFound } from 'next/navigation';
import { projectBySlug, type Locale } from '@/data/projects';
import { ui } from '@/i18n/ui';
import Sidebar from './Sidebar';
import SubPage from './SubPage';
import { workSidebar } from './workSidebar';
import styles from './subpage.module.css';

export default function ProjectView({ locale, slug }: { locale: Locale; slug: string }) {
  const project = projectBySlug(slug);
  if (!project) notFound();
  const t = ui[locale];
  return (
    <SubPage
      locale={locale}
      title={project.title[locale]}
      sidebar={<Sidebar label={t.projects} groups={workSidebar(locale, { page: 'project', slug })} />}
    >
      <article className={styles.blocks}>
        <header>
          <p>{project.num}</p>
          <h2>{project.title[locale]}</h2>
          <p className={styles.line}>{project.line[locale]}</p>
        </header>
        <div className={styles.stage}>{t.comingSoon}</div>
      </article>
    </SubPage>
  );
}
