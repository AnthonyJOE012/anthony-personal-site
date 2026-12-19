/*
  Figma craft page: small interaction pieces, in two sidebar groups.
  ready: has a block slot on the page now (the others are grey "soon" entries).
  A slot shows its live component once one is mapped in src/components/craft/registry.ts;
  until then it keeps the media placeholder.
*/
import type { Locale } from './projects';

export interface CraftItem {
  key: string;
  title: Record<Locale, string>;
  ready: boolean;
}

export interface CraftGroup {
  key: string;
  title: Record<Locale, string>;
  items: readonly CraftItem[];
}

export const craftGroups = [
  {
    key: 'interaction',
    title: { en: 'interaction', zh: '交互实验' },
    items: [
      { key: 'undo-send-button', title: { en: 'Undo send button', zh: '撤回发送按钮' }, ready: true },
      { key: 'input', title: { en: 'input', zh: '输入框' }, ready: true },
      { key: 'select', title: { en: 'select', zh: '下拉选择' }, ready: false },
      { key: 'switch', title: { en: 'switch', zh: '开关' }, ready: false },
      { key: 'slider', title: { en: 'slider', zh: '滑块' }, ready: false },
    ],
  },
  {
    key: 'components',
    title: { en: 'components', zh: '组件实验' },
    items: [
      // Opens the site menu directly, without a corresponding demo block.
      { key: 'command-menu', title: { en: 'command menu', zh: '命令菜单' }, ready: false },
      { key: 'dialog', title: { en: 'dialog', zh: '对话框' }, ready: false },
      { key: 'tooltip', title: { en: 'tooltip', zh: '提示气泡' }, ready: false },
    ],
  },
] as const satisfies readonly CraftGroup[];

export type CraftKey = (typeof craftGroups)[number]['items'][number]['key'];
