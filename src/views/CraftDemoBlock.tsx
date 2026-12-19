/* One craft section: its mapped demo when there is one, otherwise the media placeholder. */
import type { CraftItem } from '../data/craft';
import type { Locale } from '../data/projects';
import type { CraftDemo } from '../components/craft/registry';
import { ui } from '../i18n/ui';
import styles from './subpage.module.css';

export default function CraftDemoBlock({
  item,
  locale,
  Demo,
}: {
  item: CraftItem;
  locale: Locale;
  Demo?: CraftDemo;
}) {
  return (
    <section id={item.key} className={styles.block}>
      <div className={styles.stage}>{Demo ? <Demo locale={locale} /> : ui[locale].media}</div>
      <h2 className={styles.title}>{item.title[locale]}</h2>
    </section>
  );
}
