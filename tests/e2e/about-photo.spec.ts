import { expect, test, type Page } from '@playwright/test';
import { POINTER_MAGNET_PAUSED_ATTR } from '../../src/components/pointerMagnet';
import { textLayout, trackErrors } from './helpers';

function readPhoto(page: Page) {
  return page.locator('[data-portrait]').evaluate((element, pausedAttribute) => {
    const photo = element as HTMLElement;
    const rect = photo.getBoundingClientRect();
    const matrix = new DOMMatrixReadOnly(getComputedStyle(photo).transform);
    return {
      x: Number(matrix.m41.toFixed(2)),
      y: Number(matrix.m42.toFixed(2)),
      dragX: Number.parseFloat(photo.style.getPropertyValue('--drag-x')) || 0,
      dragY: Number.parseFloat(photo.style.getPropertyValue('--drag-y')) || 0,
      magnet: photo.style.translate,
      dragging: photo.hasAttribute('data-dragging'),
      moving: photo.hasAttribute(pausedAttribute),
      cx: rect.x + rect.width / 2,
      cy: rect.y + rect.height / 2,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
  }, POINTER_MAGNET_PAUSED_ATTR);
}

function overlapWithPhoto(page: Page) {
  return page.evaluate(() => {
    const photo = document.querySelector('[data-portrait]')!.getBoundingClientRect();
    const image = document.querySelector('[data-portrait] img')!.getBoundingClientRect();
    const inset = Math.min(photo.width, photo.height) * 0.045;
    let text = 0;
    let photoImage = 0;
    for (const run of document.querySelectorAll('[class*="_run"]')) {
      const rect = run.getBoundingClientRect();
      if (
        rect.x < photo.right - inset &&
        rect.x + rect.width > photo.left + inset &&
        rect.y < photo.bottom - inset &&
        rect.y + rect.height > photo.top + inset
      ) text++;
      if (
        rect.x < image.right &&
        rect.x + rect.width > image.left &&
        rect.y < image.bottom &&
        rect.y + rect.height > image.top
      ) photoImage++;
    }
    return { text, photoImage };
  });
}

async function waitForReturn(page: Page) {
  await page.waitForFunction(
    (pausedAttribute) => {
      const photo = document.querySelector('[data-portrait]') as HTMLElement | null;
      if (!photo) return false;
      const x = Number.parseFloat(photo.style.getPropertyValue('--drag-x')) || 0;
      const y = Number.parseFloat(photo.style.getPropertyValue('--drag-y')) || 0;
      return Math.abs(x) < 0.02 && Math.abs(y) < 0.02 && !photo.hasAttribute(pausedAttribute);
    },
    POINTER_MAGNET_PAUSED_ATTR,
    { timeout: 6_000 },
  );
}

for (const [language, path] of [
  ['English', '/about/'],
  ['Chinese', '/zh/about/'],
] as const) {
  test(`${language}: sentence hover, magnetic hover, drag return and text flow stay in sync`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-sentence="0"]').first().waitFor();
    expect(
      await page.evaluate(() =>
        [...new Set([...document.querySelectorAll('[data-sentence]')].map((element) => element.getAttribute('data-sentence')))].sort(),
      ),
    ).toEqual(['0', '1', '2', '3']);
    const base = await readPhoto(page);
    const baseLayout = await textLayout(page);

    await page.locator('[data-sentence="0"]').first().hover();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const colors: Record<string, Set<string>> = {};
          for (const element of document.querySelectorAll('[data-sentence]')) {
            const index = element.getAttribute('data-sentence')!;
            (colors[index] ??= new Set()).add(getComputedStyle(element).color);
          }
          return Object.fromEntries(Object.entries(colors).map(([index, values]) => [index, [...values]]));
        }),
      )
      .toMatchObject({
        '0': ['rgb(0, 0, 0)'],
        '1': ['rgb(166, 166, 166)'],
        '2': ['rgb(166, 166, 166)'],
        '3': ['rgb(166, 166, 166)'],
      });
    await page.mouse.move(8, 8);

    // The motion/prototyping clause and the code clause are two independent hover groups.
    await page.locator('[data-sentence="2"]').first().hover();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const colors: Record<string, Set<string>> = {};
          for (const element of document.querySelectorAll('[data-sentence]')) {
            const index = element.getAttribute('data-sentence')!;
            (colors[index] ??= new Set()).add(getComputedStyle(element).color);
          }
          return Object.fromEntries(Object.entries(colors).map(([index, values]) => [index, [...values]]));
        }),
      )
      .toMatchObject({
        '0': ['rgb(166, 166, 166)'],
        '1': ['rgb(166, 166, 166)'],
        '2': ['rgb(0, 0, 0)'],
        '3': ['rgb(166, 166, 166)'],
      });
    await page.mouse.move(8, 8);

    await page.mouse.move(base.left - 20, base.top + base.height / 2);
    await expect.poll(async () => (await readPhoto(page)).magnet).not.toBe('');
    const attracted = await readPhoto(page);
    expect(Number.parseFloat(attracted.magnet)).toBeLessThan(-0.8);
    expect(Number.parseFloat(attracted.magnet)).toBeGreaterThan(-14);
    expect(await textLayout(page)).toBe(baseLayout);

    await page.mouse.move(8, 8);
    await expect.poll(async () => (await readPhoto(page)).magnet).toBe('');

    // The hit box is inset from the visual border by 4.5%.
    await page.mouse.move(base.left + 3, base.cy);
    await page.mouse.down();
    await page.mouse.move(base.left + 83, base.cy);
    expect((await readPhoto(page)).dragging).toBe(false);
    await page.mouse.up();
    expect(await textLayout(page)).toBe(baseLayout);

    await page.mouse.move(base.cx, base.cy);
    await page.mouse.down();
    await page.mouse.move(base.cx - 180, base.cy + 85, { steps: 8 });
    await expect.poll(async () => (await readPhoto(page)).dragging).toBe(true);
    const held = await readPhoto(page);
    expect(held.dragX).toBeLessThan(-120);
    expect(held.dragY).toBeGreaterThan(20);
    expect(await textLayout(page)).not.toBe(baseLayout);
    expect(await overlapWithPhoto(page)).toEqual({ text: 0, photoImage: 0 });

    await page.mouse.up();
    await page.waitForTimeout(80);
    expect((await readPhoto(page)).moving).toBe(true);
    await waitForReturn(page);
    expect(await textLayout(page)).toBe(baseLayout);
    expect(await readPhoto(page)).toMatchObject({ dragX: 0, dragY: 0, dragging: false, moving: false });

    expect(errors).toEqual([]);
  });
}

test.describe('About on a touch screen', () => {
  test.use({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });

  for (const path of ['/about/', '/zh/about/']) {
    test(`touch drag reflows and returns (${path})`, async ({ page, context }) => {
      const errors = trackErrors(page);
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await page.locator('[data-sentence="0"]').first().waitFor();
      const base = await readPhoto(page);
      const baseLayout = await textLayout(page);
      const client = await context.newCDPSession(page);

      await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: base.cx, y: base.cy, id: 1 }],
      });
      await page.waitForTimeout(70);
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: base.cx - 55, y: base.cy + 30, id: 1 }],
      });
      await expect.poll(async () => (await readPhoto(page)).dragging).toBe(true);
      const held = await readPhoto(page);
      expect(held.dragX).toBeLessThan(-35);
      expect(await textLayout(page)).not.toBe(baseLayout);
      expect(await overlapWithPhoto(page)).toEqual({ text: 0, photoImage: 0 });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await waitForReturn(page);
      expect(await textLayout(page)).toBe(baseLayout);
      expect((await readPhoto(page)).magnet).toBe('');

      expect(errors).toEqual([]);
    });
  }
});
