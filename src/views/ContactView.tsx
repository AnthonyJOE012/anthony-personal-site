/*
  Figma contact: four big words, each with its address in small type to the right, and a big
  rabbit behind them (the 3D model of the carousel's rabbit 11).
  "email" copies the address; the others open the profile in a new tab.
*/
import CopyEmail from '@/components/CopyEmail';
import ContactRabbit from '@/components/rabbit/ContactRabbit';
import type { Locale } from '@/data/projects';
import { contacts } from '@/data/site';
import { ui } from '@/i18n/ui';
import SubPage from './SubPage';
import styles from './contact.module.css';

export default function ContactView({ locale }: { locale: Locale }) {
  return (
    <SubPage locale={locale} title={ui[locale].nav.contact}>
      <ContactRabbit />
      <ul className={styles.list}>
        {contacts.map((c) => (
          <li key={c.key} className={styles.row}>
            {c.key === 'email' ? (
              <CopyEmail
                locale={locale}
                email={c.detail}
                label={c.label}
                className="link link--display"
                detailClassName={styles.detail}
              />
            ) : (
              <>
                <a className="link link--display" href={c.href} target="_blank" rel="noreferrer">
                  {c.label}
                </a>
                <a className={`link ${styles.detail}`} href={c.href} target="_blank" rel="noreferrer">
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
