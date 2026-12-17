/*
  Figma sidebar of work and craft: groups with a heading and a list.
  An item is a link, the current page (red block, not a link) or "soon" (grey, not a link).
*/
import Link from 'next/link';
import { MenuButton } from '@/components/CommandMenu';
import SectionLink from '@/components/SectionLink';
import styles from './subpage.module.css';

/*
  A label with no Chinese in it ("3D · La Ronde") says lang="en", so on a Chinese page it
  keeps the red block made for Latin letters (see .link in global.css).
*/
function labelLang(label: string): 'en' | undefined {
  return /[\u2e80-\u9fff\uff00-\uffef]/.test(label) ? undefined : 'en';
}

export interface SidebarItem {
  key: string;
  label: string;
  href?: string;
  opensMenu?: boolean;
  current?: boolean;
}

export interface SidebarGroup {
  key: string;
  title: string;
  items: SidebarItem[];
}

export default function Sidebar({ label, groups }: { label: string; groups: SidebarGroup[] }) {
  return (
    <nav id="index" className={styles.aside} aria-label={label}>
      {groups.map((group) => (
        <section key={group.key} className={styles.group}>
          <h2 className={styles.heading}>{group.title}</h2>
          <ul className={styles.list}>
            {group.items.map((item) => (
              <li key={item.key}>
                {item.current ? (
                  <span className="link is-current" aria-current="page" lang={labelLang(item.label)}>
                    {item.label}
                  </span>
                ) : item.opensMenu ? (
                  <MenuButton>{item.label}</MenuButton>
                ) : item.href?.startsWith('#') ? (
                  <SectionLink className="link" href={item.href} lang={labelLang(item.label)}>
                    {item.label}
                  </SectionLink>
                ) : item.href ? (
                  <Link className="link" href={item.href} lang={labelLang(item.label)}>
                    {item.label}
                  </Link>
                ) : (
                  <span className="link is-soon" lang={labelLang(item.label)}>
                    {item.label}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}
