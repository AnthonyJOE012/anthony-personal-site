/* The work page's sidebar: the index of the blocks on that page (a click scrolls to the block). */
import { others, projects, workGroups, type Locale } from '@/data/projects';
import { ui } from '@/i18n/ui';
import type { SidebarGroup } from './Sidebar';

export function workSidebar(locale: Locale): SidebarGroup[] {
  return [
    {
      key: 'work',
      title: workGroups.work[locale],
      items: projects.map((p) => ({
        key: p.num,
        // a project without a page yet is a grey "coming soon"
        label: p.slug ? p.title[locale] : ui[locale].soon,
        href: p.slug ? `#p${p.num}` : undefined,
      })),
    },
    {
      key: 'others',
      title: workGroups.others[locale],
      items: others.map((o) => ({
        key: o.key,
        label: o.title[locale],
        href: o.ready ? `#${o.key}` : undefined,
      })),
    },
  ];
}
