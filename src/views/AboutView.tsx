/*
  Figma about: one big centred paragraph with the photo in the middle.
  Next step: the words flow around the photo (measured with Pretext), as he asked.
*/
import type { Locale } from '@/data/projects';
import { ui } from '@/i18n/ui';
import SubPage from './SubPage';
import styles from './about.module.css';

const text = {
  en: 'Hello! I’m Anthony👀, a design student at Nanchang Hangkong University🎓. I specialize in interaction design💼, with a focus on motion, prototyping, and implementing designs through code—all with the goal of making products easier for people to use🧑🏻‍💻.',
  zh: '你好！我叫邹中平👀，南昌航空大学设计专业的学生🎓。我专注于交互设计💼，一直在探索动效、原型，以及用代码实现设计，希望能够让更多人们更轻松地使用产品🧑🏻‍💻。',
};

export default function AboutView({ locale }: { locale: Locale }) {
  return (
    <SubPage locale={locale} title={ui[locale].nav.about} className={styles.about}>
      <p className={styles.text}>{text[locale]}</p>
      <figure className={styles.photo}>
        <img
          className={styles.image}
          src="/images/anthony.webp"
          width={548}
          height={731}
          alt="Anthony"
          decoding="async"
        />
        <figcaption className={styles.signature}>Anthony</figcaption>
      </figure>
    </SubPage>
  );
}
