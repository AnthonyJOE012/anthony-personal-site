import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { craftDemos } from '../../src/components/craft/registry';
import { craftGroups, type CraftItem } from '../../src/data/craft';
import type { Locale, ProjectBlock, ProjectCover as ProjectCoverData } from '../../src/data/projects';
import CraftDemoBlock from '../../src/views/CraftDemoBlock';
import ProjectBlocks from '../../src/views/ProjectBlocks';
import ProjectCover from '../../src/views/ProjectCover';

const blocks: ProjectBlock[] = [
  {
    type: 'text',
    heading: 'Overview',
    paragraphs: ['First paragraph.', 'Second <paragraph>.'],
  },
  {
    type: 'image',
    src: '/work/flow.webp',
    alt: 'Flow diagram',
    caption: 'The main flow',
    width: 1200,
    height: 675,
  },
  {
    type: 'video',
    src: '/work/demo.mp4',
    poster: '/work/demo.webp',
    alt: 'The assistant drafting a reply',
    caption: 'Reply preview',
    autoplay: true,
    loop: true,
    controls: false,
  },
  {
    type: 'gallery',
    columns: 3,
    images: [
      { src: '/work/one.webp', alt: 'First screen', caption: 'First' },
      { src: '/work/two.webp', alt: 'Second screen' },
    ],
  },
];

describe('ProjectBlocks', () => {
  const html = renderToStaticMarkup(createElement(ProjectBlocks, { blocks }));

  it('renders text headings and paragraphs', () => {
    expect(html).toContain('<h2');
    expect(html).toContain('Overview');
    expect(html).toContain('<p');
    expect(html).toContain('First paragraph.');
    expect(html).toContain('Second &lt;paragraph&gt;.');
  });

  it('renders image dimensions, alt text, captions and lazy loading', () => {
    expect(html).toContain('src="/work/flow.webp"');
    expect(html).toContain('alt="Flow diagram"');
    expect(html).toContain('width="1200"');
    expect(html).toContain('height="675"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).toContain('<figcaption');
    expect(html).toContain('The main flow');
  });

  it('renders video settings and its accessible label', () => {
    expect(html).toContain('src="/work/demo.mp4"');
    expect(html).toContain('poster="/work/demo.webp"');
    expect(html).toContain('aria-label="The assistant drafting a reply"');
    expect(html.toLowerCase()).toContain('autoplay=""');
    expect(html).toContain('loop=""');
    expect(html).toContain('muted=""');
    expect(html.toLowerCase()).toContain('playsinline=""');
    expect(html).toContain('Reply preview');
    expect(html.toLowerCase()).not.toMatch(/<video[^>]*controls=""/);
  });

  it('renders a multi-column gallery with every image and caption', () => {
    expect(html).toContain('data-columns="3"');
    expect(html).toContain('src="/work/one.webp"');
    expect(html).toContain('alt="First screen"');
    expect(html).toContain('src="/work/two.webp"');
    expect(html).toContain('alt="Second screen"');
    expect(html).toContain('First');
    expect(html.match(/<figure/g)?.length).toBeGreaterThanOrEqual(4);
  });

  it('renders nothing when a project has no content yet', () => {
    expect(renderToStaticMarkup(createElement(ProjectBlocks, { blocks: [] }))).toBe('');
  });
});

describe('ProjectCover', () => {
  it('renders an image cover as a lazy decorative image', () => {
    const html = renderToStaticMarkup(
      createElement(ProjectCover, {
        cover: { type: 'image', src: '/work/cover.webp' } satisfies ProjectCoverData,
      }),
    );
    expect(html).toContain('src="/work/cover.webp"');
    expect(html).toContain('alt=""');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
  });

  it('renders a video cover that autoplays muted and inline', () => {
    const html = renderToStaticMarkup(
      createElement(ProjectCover, {
        cover: { type: 'video', src: '/work/cover.mp4', poster: '/work/cover.webp' } satisfies ProjectCoverData,
      }),
    );
    expect(html).toContain('src="/work/cover.mp4"');
    expect(html).toContain('poster="/work/cover.webp"');
    expect(html.toLowerCase()).toContain('autoplay=""');
    expect(html).toContain('muted=""');
    expect(html).toContain('loop=""');
    expect(html.toLowerCase()).toContain('playsinline=""');
  });
});

describe('craft demo registry', () => {
  const keys = new Set<string>(craftGroups.flatMap((group) => group.items.map((item) => item.key)));

  it('only maps keys that exist in the craft data', () => {
    for (const key of Object.keys(craftDemos)) expect(keys.has(key), key).toBe(true);
  });

  it('renders a mapped component in place of the placeholder', () => {
    function Demo({ locale }: { locale: Locale }) {
      return createElement('button', { type: 'button' }, `live ${locale}`);
    }

    const item: CraftItem = {
      key: 'undo-send-button',
      title: { en: 'Undo send button', zh: '撤回发送按钮' },
      ready: true,
    };
    const live = renderToStaticMarkup(createElement(CraftDemoBlock, { item, locale: 'en', Demo }));
    expect(live).toContain('id="undo-send-button"');
    expect(live).toContain('<button type="button">live en</button>');
    expect(live).toContain('Undo send button');
    expect(live).not.toContain('Coming soon');

    const placeholder = renderToStaticMarkup(createElement(CraftDemoBlock, { item, locale: 'zh' }));
    expect(placeholder).toContain('图片或视频');
    expect(placeholder).toContain('撤回发送按钮');
  });
});
