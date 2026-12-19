/*
  The twelve projects on the carousel, in the order of the progress dots.
  seat: the rabbit (Blender seat empty) that carries the project. All twelve seats are in play,
  so following the labels 01→…→12 is one clockwise 30° step after another and wraps to 01.
  cardTitle keeps the line breaks of the Figma card.
  facts: the columns at the top of the project page (Figma work / 01), one string per line.
  cover: optional image or looping video for the work page block.
  content: optional project-page body, one block list per language.
*/
import { ui } from '../i18n/ui';

export type Locale = 'en' | 'zh';

export interface ProjectFacts {
  type: string[];
  role: string[];
  duration: string[];
  tools: string[];
  scope: string[];
}

/** Image or looping video at the top of a project's block on the work page. */
export interface ProjectCover {
  type: 'image' | 'video';
  src: string;
  poster?: string;
}

export interface ProjectImage {
  src: string;
  alt: string;
  caption?: string;
  width?: number;
  height?: number;
}

export interface ProjectTextBlock {
  type: 'text';
  heading?: string;
  paragraphs: string[];
}

export interface ProjectImageBlock extends ProjectImage {
  type: 'image';
}

export interface ProjectVideoBlock {
  type: 'video';
  src: string;
  /** describes the video for screen readers and when the poster has not loaded yet */
  alt: string;
  poster?: string;
  caption?: string;
  /** autoplay is always muted so browsers allow it; controls default to true */
  autoplay?: boolean;
  loop?: boolean;
  controls?: boolean;
}

export interface ProjectGalleryBlock {
  type: 'gallery';
  columns?: 2 | 3;
  images: ProjectImage[];
}

/** One slice of a project page body, rendered by ProjectBlocks in order. */
export type ProjectBlock =
  | ProjectTextBlock
  | ProjectImageBlock
  | ProjectVideoBlock
  | ProjectGalleryBlock;

export type ProjectContent = Record<Locale, ProjectBlock[]>;

export interface Project {
  num: string;
  slug: string | null;
  seat: string;
  title: Record<Locale, string>;
  cardTitle: Record<Locale, string>;
  line: Record<Locale, string>;
  facts?: Record<Locale, ProjectFacts>;
  cover?: ProjectCover;
  content?: ProjectContent;
}

/** Shown for a project slot that has no name or content yet. */
const soon = { en: ui.en.soon, zh: ui.zh.soon } as const;

export const projects: Project[] = [
  {
    num: '01',
    slug: 'meeting-follow-up-agent',
    seat: 'seat_01',
    title: { en: 'Meeting Follow-up Agent', zh: '会后跟进 Agent' },
    cardTitle: { en: 'Meeting\nFollow-up\nAgent', zh: '会后跟进\nAgent' },
    line: { en: 'Follow-ups that ask before they send.', zh: '发出去之前，先问你一声。' },
    facts: {
      en: {
        type: ['Self-initiated', 'Web app, AI agent'],
        role: ['Product designer (solo)', 'Research, flows, UI, code'],
        duration: ['6 weeks', 'Month to month, year'],
        tools: ['Figma, Claude Code, React'],
        scope: ['User flow', 'Permission model', 'Design system', '12 screens', 'Coded demo'],
      },
      zh: {
        type: ['自发项目', 'Web 应用，AI agent'],
        role: ['产品设计师（独立完成）', '调研、流程、界面、代码'],
        duration: ['6 周', '几月到几月，哪一年'],
        tools: ['Figma, Claude Code, React'],
        scope: ['用户流程', '权限模型', '设计系统', '12 个界面', '代码 demo'],
      },
    },
  },
  {
    num: '02',
    slug: 'ai-shopping-agent',
    seat: 'seat_02',
    title: { en: 'AI Shopping Agent', zh: 'AI 购物 Agent' },
    cardTitle: { en: 'AI\nShopping\nAgent', zh: 'AI 购物\nAgent' },
    line: { en: 'Shows why it picked, before you pay.', zh: '付款之前，先告诉你为什么选它。' },
  },
  {
    num: '03',
    slug: 'live-task-list',
    seat: 'seat_03',
    title: { en: 'Live Task List', zh: '实时任务清单' },
    cardTitle: { en: 'Live\nTask\nList', zh: '实时\n任务清单' },
    line: { en: 'What the agent is doing, while it works.', zh: 'Agent 在做什么，边做边给你看。' },
  },
  ...['04', '05', '06', '07', '08', '09', '10', '11', '12'].map((num, i) => ({
    num,
    slug: null,
    seat: [
      'seat_04',
      'seat_05',
      'seat_06',
      'seat_07',
      'seat_08',
      'seat_09',
      'seat_10',
      'seat_11',
      'seat_12',
    ][i],
    title: soon,
    cardTitle: soon,
    line: { en: '', zh: '' },
  })),
];

export function projectHref(p: Project, locale: Locale): string {
  const base = locale === 'zh' ? '/zh' : '';
  return p.slug ? `${base}/work/${p.slug}/` : `${base}/work/`;
}

/** The projects that have their own page under /work/. */
export const projectSlugs = projects.flatMap((p) => (p.slug ? [p.slug] : []));

export function projectBySlug(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}

/**
  Figma work sidebar, group "others": smaller pieces outside the twelve projects.
  The ones without a block yet are grey and say "Coming soon" after their kind.
*/
export interface OtherWork {
  key: string;
  title: Record<Locale, string>;
  /** has a block on the work page */
  ready: boolean;
  cover?: ProjectCover;
}

export const others: OtherWork[] = [
  { key: 'la-ronde', title: { en: '3D · La Ronde', zh: '3D · La Ronde' }, ready: true },
  { key: 'brand-1', title: soon, ready: false },
  { key: 'brand-2', title: soon, ready: false },
  { key: 'poster-1', title: soon, ready: false },
];

/** Section heading words of the work sidebar. */
export const workGroups = {
  work: { en: 'work', zh: '作品' },
  others: { en: 'others', zh: '其他作品' },
} satisfies Record<string, Record<Locale, string>>;
