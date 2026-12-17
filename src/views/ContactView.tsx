/*
  Figma contact: four big words, each with its address in small type to the right, and a big
  rabbit behind them (the Blender render of the Figma frame).
  "email" copies the address; the others open the profile in a new tab.
  The words and addresses are the same in both languages; lang="en" keeps the red block
  made for Latin letters on the Chinese page (see .link in global.css).
*/
import CopyEmail from '@/components/CopyEmail';
import ContactPicture from '@/components/rabbit/ContactPicture';
import type { Locale } from '@/data/projects';
import { contacts } from '@/data/site';
import { ui } from '@/i18n/ui';
import SubPage from './SubPage';
import styles from './contact.module.css';

export default function ContactView({ locale }: { locale: Locale }) {
  return (
    <SubPage locale={locale} title={ui[locale].nav.contact}>
      <ContactPicture />
      <ul className={styles.list}>
        {contacts.map((c) => (
          <li key={c.key} className={styles.row}>
            {c.key === 'email' ? (
              <CopyEmail
                locale={locale}
                email={c.detail}
                label={c.label}
                labelLang="en"
                className="link link--display"
                detailClassName={styles.detail}
              />
            ) : (
              <>
                <a className="link link--display" href={c.href} target="_blank" rel="noreferrer" lang="en">
                  {c.label}
                </a>
                <a className={`link ${styles.detail}`} href={c.href} target="_blank" rel="noreferrer" lang="en">
                  {c.detail}
                </a>
              </>
            )}
          </li>
        ))}
      </ul>
    </SubPage>
  );
}
