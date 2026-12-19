/*
  Figma work / 01 and zh / work / 01: a project page has no sidebar and opens with a header:
  the project's name in three bold lines, its facts in three columns, the number top right.
  The big name stays English in both languages, as in the Chinese frame; the facts are
  written per language in src/data/projects.ts. A project without facts yet shows the name
  and the number only.
*/
import { notFound } from 'next/navigation';
import { projectBySlug, type Locale, type ProjectFacts } from '@/data/projects';
import { ui } from '@/i18n/ui';
import ProjectBlocks from './ProjectBlocks';
import SubPage from './SubPage';
import styles from './project.module.css';

/* in reading order; the grid puts them in columns: type and role, duration and tools, scope */
const factKeys = ['type', 'role', 'duration', 'tools', 'scope'] as const satisfies readonly (keyof ProjectFacts)[];

export default function ProjectView({ locale, slug }: { locale: Locale; slug: string }) {
  const project = projectBySlug(slug);
  if (!project) notFound();
  const labels = ui[locale].facts;
  const facts = project.facts?.[locale];
  const blocks = project.content?.[locale] ?? [];
  return (
    <SubPage locale={locale}>
      <header className={styles.header}>
        <h1 className={styles.title} lang="en">
          {project.cardTitle.en}
        </h1>
        {facts && (
          <dl className={styles.facts}>
            {factKeys.map((key) => (
              <div key={key} className={key === 'scope' ? styles.scope : undefined}>
                <dt>{labels[key]}</dt>
                <dd>{facts[key].join('\n')}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className={styles.number}>{project.num}</p>
      </header>
      <ProjectBlocks blocks={blocks} />
    </SubPage>
  );
}
