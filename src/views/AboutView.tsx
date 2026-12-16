/*
  Figma about: one big centred paragraph with the photo in the middle.
  Next step: the words flow around the photo (measured with Pretext), as he asked.
*/
import type { Locale } from '@/data/projects';
import { ui } from '@/i18n/ui';
import SubPage from './SubPage';
import styles from './about.module.css';

const text = {
  en: 'Hello👀! I’m Anthony, a designer focused on interaction who also explores other kinds of design, studying at Nanchang Hangkong University🎓. Passionate about AI agents💼, making what the AI is doing easy to see, steer and undo, with motion, prototyping and code🧑🏻‍💻.',
  zh: '你好👀！我是 Anthony，主攻交互、也在探索其他设计方向的设计师，在南昌航空大学读书🎓。我关注 AI agent💼，想用动效、原型和代码，让 AI 正在做的事看得清、管得住、撤得回🧑🏻‍💻。',
};

export default function AboutView({ locale }: { locale: Locale }) {
  return (
    <SubPage locale={locale} title={ui[locale].nav.about} className={styles.about}>
      <p className={styles.text}>{text[locale]}</p>
      <figure className={styles.photo}>
        <div className={styles.image} role="img" aria-label="Anthony" />
        <figcaption className={styles.signature}>Anthony</figcaption>
      </figure>
    </SubPage>
  );
}
