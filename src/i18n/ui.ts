/* Interface words in both languages. Longer page copy lives with each page view. */
import type { Locale } from '../data/projects';

export const ui = {
  en: {
    greeting: 'hello,\nI’m anthony!',
    nav: { about: 'about', work: 'work', craft: 'craft', contact: 'contact' },
    mainMenu: 'Main',
    projects: 'Projects',
    back: '< back',
    index: 'index',
    // grey sidebar entries that have no page yet, and the words on an empty image block
    soon: 'coming soon',
    media: 'coming soon',
    // headings of the facts at the top of a project page (Figma work / 01)
    facts: {
      type: 'Project Type:',
      role: 'Role:',
      duration: 'Project Duration:',
      tools: 'Built with:',
      scope: 'Scope of Work:',
    },
  },
  zh: {
    greeting: '你好，\n我是 邹中平！',
    nav: { about: '关于我', work: '作品', craft: '小实验', contact: '联系我' },
    mainMenu: '主菜单',
    projects: '项目',
    back: '< 返回',
    index: '目录',
    soon: '即将到来',
    media: '图片或视频',
    facts: {
      type: '项目类型：',
      role: '角色：',
      duration: '项目周期：',
      tools: '使用工具：',
      scope: '工作范围：',
    },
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
