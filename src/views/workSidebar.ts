/* The work sidebar's groups, shared by the work page (links scroll to blocks) and the project pages. */
import { others, projectHref, projects, workGroups, type Locale } from '@/data/projects';
import { localePath } from '@/i18n/ui';
import type { SidebarGroup } from './Sidebar';

export function workSidebar(locale: Locale, place: { page: 'work' } | { page: 'project'; slug: string }): SidebarGroup[] {
  const onWork = place.page === 'work';
  const workPath = localePath(locale, '/work/');
  return [
    {
      key: 'work',
      title: workGroups.work[locale],
      items: projects.map((p) => ({
        key: p.num,
        label: p.slug ? p.title[locale] : `${locale === 'zh' ? '项目' : 'Project'} ${p.num}`,
        current: !onWork && p.slug === place.slug,
        // work page: a table of contents for the blocks below; project pages: go to that project
        href: p.slug ? (onWork ? `#p${p.num}` : projectHref(p, locale)) : undefined,
      })),
    },
    {
      key: 'others',
      title: workGroups.others[locale],
      items: others.map((o) => ({
        key: o.key,
        label: o.title[locale],
        href: o.ready ? (onWork ? `#${o.key}` : `${workPath}#${o.key}`) : undefined,
      })),
    },
  ];
}
