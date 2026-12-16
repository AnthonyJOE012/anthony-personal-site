/*
  Figma sidebar of work, craft and the project pages: groups with a heading and a list.
  An item is a link, the current page (red block, not a link) or "soon" (grey, not a link).
*/
import Link from 'next/link';
import styles from './subpage.module.css';

export interface SidebarItem {
  key: string;
  label: string;
  href?: string;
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
                  <span className="link is-current" aria-current="page">
                    {item.label}
                  </span>
                ) : item.href ? (
                  <Link className="link" href={item.href}>
                    {item.label}
                  </Link>
                ) : (
                  <span className="link is-soon">{item.label}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}
