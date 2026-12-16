/* Interface words in both languages. Longer page copy lives with each page view. */
import type { Locale } from '../data/projects';

export const ui = {
  en: {
    greeting: 'hello,\nI’m anthony!',
    nav: { about: 'about', work: 'work', craft: 'craft', contact: 'contact' },
    mainMenu: 'Main',
    projects: 'Projects',
    back: '< back',
    soon: 'soon',
    comingSoon: 'Content coming soon.',
    media: 'image or video',
  },
  zh: {
    greeting: '你好，\n我是 anthony！',
    nav: { about: '关于', work: '作品', craft: '小实验', contact: '联系' },
    mainMenu: '主菜单',
    projects: '项目',
    back: '< 返回',
    soon: '即将上线',
    comingSoon: '内容即将上线。',
    media: '图片或视频',
  },
} satisfies Record<Locale, unknown>;

export function localePath(locale: Locale, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return locale === 'zh' ? `/zh${clean === '/' ? '/' : clean}` : clean;
}

/** The same page in the other language. */
export function switchLocalePath(pathname: string, to: Locale): string {
  const bare = pathname.replace(/^\/zh(?=\/|$)/, '') || '/';
  const withSlash = bare.endsWith('/') ? bare : `${bare}/`;
  return to === 'zh' ? (withSlash === '/' ? '/zh/' : `/zh${withSlash}`) : withSlash;
}
