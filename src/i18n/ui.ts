/* Interface words in both languages. Page copy lives with each page. */
import type { Locale } from '../data/projects';

export const ui = {
  en: {
    greeting: 'hello,\nI’m anthony!',
    nav: { about: 'about', work: 'work', craft: 'craft', contact: 'contact' },
    back: '< back',
  },
  zh: {
    greeting: '你好，\n我是 anthony！',
    nav: { about: '关于', work: '作品', craft: '小实验', contact: '联系' },
    back: '< 返回',
  },
} satisfies Record<Locale, unknown>;

export function localePath(locale: Locale, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return locale === 'zh' ? `/zh${clean === '/' ? '/' : clean}` : clean;
}

/** The same page in the other language. */
export function switchLocalePath(pathname: string, to: Locale): string {
  const bare = pathname.replace(/^\/zh(?=\/|$)/, '') || '/';
  return to === 'zh' ? (bare === '/' ? '/zh/' : `/zh${bare}`) : bare;
}
