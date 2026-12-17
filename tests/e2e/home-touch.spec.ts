import { expect, test, type CDPSession, type Page } from '@playwright/test';
import {
  currentProject,
  rigState,
  trackErrors,
  waitForIntroEnd,
  waitForIntroStart,
  waitForSettled,
} from './helpers';

async function loadCarousel(page: Page) {
  await page.goto('/?hc-debug', { waitUntil: 'domcontentloaded' });
  await waitForIntroStart(page);
  await waitForIntroEnd(page);
  await waitForSettled(page);
}

async function swipe(client: CDPSession, page: Page, dx: number, intervalMs = 25) {
  const box = await page.locator('.hc-stage').boundingBox();
  if (!box) throw new Error('Carousel stage is not visible');
  // Start with room for the swipe in the chosen direction, well away from the small card.
  const x = box.x + box.width * (dx < 0 ? 0.85 : 0.15);
  const y = box.y + box.height * 0.98;
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id: 3 }],
  });
  await page.waitForTimeout(30);
  for (const fraction of [0.25, 0.5, 0.75, 1]) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + dx * fraction, y, id: 3 }],
    });
    await page.waitForTimeout(intervalMs);
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.describe('a medium-speed touch swipe turns exactly one project', () => {
  test.use({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });

  test('a medium-speed full-width swipe turns one project; a short swipe snaps back', async ({ page, context }) => {
    const errors = trackErrors(page);
    const client = await context.newCDPSession(page);
    await loadCarousel(page);
    expect(await currentProject(page)).toBe(1);
    const start = (await rigState(page))!.target;

    await swipe(client, page, -180);
    await expect.poll(() => currentProject(page)).toBe(2);
    await waitForSettled(page);
    expect((await rigState(page))!.target - start).toBeCloseTo(-Math.PI / 6, 3);

    // A medium-speed full-length drag still moves one step.
    await swipe(client, page, -180);
    await expect.poll(() => currentProject(page)).toBe(3);
    await waitForSettled(page);
    expect((await rigState(page))!.target - start).toBeCloseTo(-Math.PI / 3, 3);

    await swipe(client, page, 180);
    await expect.poll(() => currentProject(page)).toBe(2);
    await waitForSettled(page);

    await swipe(client, page, -12);
    await page.waitForTimeout(200);
    expect(await currentProject(page)).toBe(2);
    await waitForSettled(page);

    expect(errors).toEqual([]);
  });
});

test.describe('a fast flick can skip up to four projects', () => {
  test.use({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });

  test('01 jumps to 05, then 09; fast reverse goes back four and a fast drag never goes past four', async ({ page, context }) => {
    const errors = trackErrors(page);
    const client = await context.newCDPSession(page);
    await loadCarousel(page);
    expect(await currentProject(page)).toBe(1);
    const start = (await rigState(page))!.target;
    await page.evaluate(() => {
      const w = window as unknown as { __dotSequence?: number[] };
      w.__dotSequence = [];
      const read = () => {
        const label = document.querySelector('.hc-dot[aria-current="true"]')?.getAttribute('aria-label');
        if (!label) return;
        const num = Number(label.slice(0, 2));
        if (w.__dotSequence!.at(-1) !== num) w.__dotSequence!.push(num);
      };
      read();
      new MutationObserver(read).observe(document.querySelector('.hc-dots')!, {
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-current'],
      });
    });
    const dotSequence = () =>
      page.evaluate(() => (window as unknown as { __dotSequence?: number[] }).__dotSequence ?? []);

    await swipe(client, page, -180, 5);
    await expect.poll(() => currentProject(page)).toBe(5);
    await waitForSettled(page);
    expect((await rigState(page))!.target - start).toBeCloseTo((-4 * Math.PI) / 6, 3);
    expect(await dotSequence()).toEqual([1, 2, 3, 4, 5]);

    await swipe(client, page, -180, 5);
    await expect.poll(() => currentProject(page)).toBe(9);
    await waitForSettled(page);
    expect(await dotSequence()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);

    await swipe(client, page, 180, 5);
    await expect.poll(() => currentProject(page)).toBe(5);
    await waitForSettled(page);
    expect(await dotSequence()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 8, 7, 6, 5]);

    // A very long fast drag still stops four steps away instead of running on.
    await swipe(client, page, -320, 5);
    await expect.poll(() => currentProject(page)).toBe(9);
    await waitForSettled(page);
    expect(await dotSequence()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 8, 7, 6, 5, 6, 7, 8, 9]);

    await swipe(client, page, -12, 5);
    await page.waitForTimeout(200);
    expect(await currentProject(page)).toBe(9);
    await waitForSettled(page);

    expect(errors).toEqual([]);
  });
});

test.describe('existing touch gestures stay available', () => {
  test.use({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });

  test('tapping the rabbit still opens its card and long-press still previews six cards', async ({ page, context }) => {
    const errors = trackErrors(page);
    await loadCarousel(page);
    const stage = await page.locator('.hc-stage').boundingBox();
    const rect = await page.evaluate(() => {
      const rig = (window as unknown as {
        __hc?: { rig?: { rect: (index: number) => { cx: number; top: number; bottom: number } | null } };
      }).__hc?.rig;
      return rig?.rect(0) ?? null;
    });
    if (!stage || !rect) throw new Error('Carousel is not ready');
    // Inside the rabbit box but above its centre, so the 26px red-dot button is not the target.
    const point = { x: stage.x + rect.cx, y: stage.y + rect.top + (rect.bottom - rect.top) / 4 };
    const card = page.locator('.hc-card:not(.hc-card--hold)');

    await page.touchscreen.tap(point.x, point.y);
    await expect(card).toHaveClass(/is-open/);
    await expect(card).not.toHaveAttribute('data-floating', '');
    await expect(card).not.toHaveAttribute('data-morph', '');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForIntroStart(page);
    await waitForIntroEnd(page);
    await waitForSettled(page);
    const client = await context.newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: point.x, y: point.y, id: 7 }],
    });
    await expect.poll(() => page.locator('.hc-card--hold.is-open').count()).toBe(6);
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => page.locator('.hc-card--hold.is-open').count()).toBe(0);
    expect(errors).toEqual([]);
  });
});
