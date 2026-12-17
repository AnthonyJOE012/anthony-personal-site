/* Figma craft: small interaction pieces; the sidebar is the index of the demos on this page. */
import { craftGroups } from '@/data/craft';
import type { Locale } from '@/data/projects';
import { ui } from '@/i18n/ui';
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
      href: item.ready ? `#${item.key}` : undefined,
    })),
  }));
  const demos = craftGroups.flatMap((g) => g.items.filter((item) => item.ready));
  return (
    <SubPage locale={locale} title={t.nav.craft} sidebar={<Sidebar label={t.nav.craft} groups={groups} />}>
      <div className={styles.blocks}>
        {demos.map((item) => (
          <section key={item.key} id={item.key} className={styles.block}>
            {/* the live demo goes here */}
            <div className={styles.stage}>{t.media}</div>
            <h2 className={styles.title}>{item.title[locale]}</h2>
          </section>
        ))}
      </div>
    </SubPage>
  );
}
