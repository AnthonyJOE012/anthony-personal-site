/* Figma craft: small interaction pieces; the sidebar is the index of the demos on this page. */
import { craftGroups } from '@/data/craft';
import { craftDemos } from '@/components/craft/registry';
import type { Locale } from '@/data/projects';
import { ui } from '@/i18n/ui';
import CraftDemoBlock from './CraftDemoBlock';
import Sidebar from './Sidebar';
import SubPage from './SubPage';
import styles from './subpage.module.css';

export default function CraftView({ locale }: { locale: Locale }) {
  const t = ui[locale];
  const groups = craftGroups.map((g) => ({
    key: g.key,
    title: g.title[locale],
    items: g.items.map((item) => ({
      key: item.key,
      label: item.title[locale],
      opensMenu: item.key === 'command-menu',
      href: item.ready || craftDemos[item.key] ? `#${item.key}` : undefined,
    })),
  }));
  const demos = craftGroups.flatMap((g) =>
    g.items.filter((item) => item.ready || craftDemos[item.key]),
  );
  return (
    <SubPage locale={locale} title={t.nav.craft} sidebar={<Sidebar label={t.nav.craft} groups={groups} />}>
      <div className={styles.blocks}>
        {demos.map((item) => (
          <CraftDemoBlock key={item.key} item={item} locale={locale} Demo={craftDemos[item.key]} />
        ))}
      </div>
    </SubPage>
  );
}
