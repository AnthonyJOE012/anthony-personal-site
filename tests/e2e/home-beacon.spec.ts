import { expect, test, type Page } from '@playwright/test';
import { beaconField } from '../../src/components/carousel/beacon';
import type { RabbitRect } from '../../src/components/carousel/controller';
import {
  currentProject,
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

async function getField(page: Page) {
  const rect = await page.evaluate(() => {
    const rig = (window as unknown as {
      __hc?: { rig?: { rect: (index: number) => RabbitRect | null } };
    }).__hc?.rig;
    return rig?.rect(0) ?? null;
  });
  const stage = await page.locator('.hc-stage').boundingBox();
  if (!rect || !stage) throw new Error('Carousel field is not ready');
  const field = beaconField(rect);
  return { ...field, clientX: stage.x + field.x, clientY: stage.y + field.y };
}

async function beaconCenter(page: Page) {
  const box = await page.locator('.hc-beacon').boundingBox();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
}

async function panelCenter(page: Page) {
  const box = await page.locator('.hc-card:not(.hc-card--hold) .hc-card__panel').boundingBox();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
}

async function cursorScale(page: Page) {
  return page.evaluate(() => {
    const dot = document.querySelector('.cursor-dot');
    if (!dot) return null;
    const scale = getComputedStyle(dot).scale;
    return scale === 'none' ? 1 : Number(scale.split(' ')[0]);
  });
}

test('the red dot magnetises, fuses into a pointer-following card, and folds back outside the invisible circle', async ({ page }) => {
  const errors = trackErrors(page);
  await loadCarousel(page);
  await page.mouse.move(0, 0);
  await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'idle');

  const beacon = page.locator('.hc-beacon');
  const card = page.locator('.hc-card:not(.hc-card--hold)');
  await expect(beacon).toBeVisible();
  const field = await getField(page);
  const resting = await beaconCenter(page);
  expect(resting).not.toBeNull();
  expect(Math.hypot(resting!.x - field.clientX, resting!.y - field.clientY)).toBeLessThan(2);

  // Over the rabbit but not close to the dot: the old hover-to-card flow is gone.
  await page.mouse.move(field.clientX - 50, field.clientY);
  await page.waitForTimeout(120);
  await expect(card).not.toHaveClass(/is-open/);
  await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'idle');
  const pulled = await beaconCenter(page);
  expect(pulled!.x).toBeLessThan(field.clientX - 1);
  expect(pulled!.x).toBeGreaterThan(field.clientX - 26);

  // The pointer enters the fusion radius: dot + cursor merge, the card blooms at the pointer.
  const fusePoint = { x: field.clientX - 20, y: field.clientY };
  await page.mouse.move(fusePoint.x, fusePoint.y);
  await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'fused');
  await expect(card).toHaveClass(/is-open/);
  await expect(card).toHaveAttribute('data-floating', '');
  await expect(beacon).toBeHidden();
  await expect.poll(async () => {
    const center = await panelCenter(page);
    return center ? Math.hypot(center.x - fusePoint.x, center.y - fusePoint.y) : 999;
  }).toBeLessThan(4);
  await expect.poll(() => cursorScale(page)).toBeLessThan(0.05);

  // Still inside the judgement circle (with room for the pointer-follow sway): the card follows.
  const insidePoint = { x: field.clientX + field.radius - 30, y: field.clientY };
  await page.mouse.move(insidePoint.x, insidePoint.y);
  await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'fused');
  await expect.poll(async () => {
    const center = await panelCenter(page);
    return center ? Math.hypot(center.x - insidePoint.x, center.y - insidePoint.y) : 999;
  }).toBeLessThan(4);

  // Cross the invisible circle: the card folds back into the dot and the black cursor returns.
  const fresh = await getField(page);
  await page.mouse.move(fresh.clientX + fresh.radius + 30, fresh.clientY);
  await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'idle');
  await expect(card).not.toHaveClass(/is-open/);
  await expect(card).not.toHaveAttribute('data-floating', '');
  await expect(beacon).toBeVisible();
  await expect.poll(() => cursorScale(page)).toBeGreaterThan(0.9);
  await expect.poll(async () => {
    const center = await beaconCenter(page);
    const current = await getField(page);
    return center ? Math.hypot(center.x - current.clientX, center.y - current.clientY) : 999;
  }).toBeLessThan(4);

  expect(errors).toEqual([]);
});

test('clicking the pointer-following card opens its project page', async ({ page }) => {
  await loadCarousel(page);
  const field = await getField(page);
  const point = { x: field.clientX - 20, y: field.clientY };
  await page.mouse.move(point.x, point.y);
  await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'fused');
  await expect(page.locator('.hc-card:not(.hc-card--hold)')).toHaveClass(/is-open/);
  await page.mouse.click(point.x, point.y);
  await expect(page).toHaveURL(/\/work\/meeting-follow-up-agent\/$/);
});

test.describe('on a touch screen', () => {
  test.use({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });

  test('the current project shows a dot, and tapping it opens the anchored card', async ({ page }) => {
    const errors = trackErrors(page);
    await loadCarousel(page);
    expect(await currentProject(page)).toBe(1);
    const beacon = page.locator('.hc-beacon');
    await expect(beacon).toBeVisible();

    await beacon.tap();
    const card = page.locator('.hc-card:not(.hc-card--hold)');
    await expect(card).toHaveClass(/is-open/);
    await expect(card).not.toHaveAttribute('data-floating', '');
    await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'idle');
    await expect(beacon).toBeHidden();
    expect(await currentProject(page)).toBe(1);
    expect(errors).toEqual([]);
  });
});
