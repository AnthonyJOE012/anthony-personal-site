import { expect, test, type Page } from '@playwright/test';
import { beaconCardCenter, beaconField } from '../../src/components/carousel/beacon';
import type { RabbitRect } from '../../src/components/carousel/controller';
import { EASE_SWIFT_CSS, INTRO_DURATION_MS } from '../../src/motion';
import {
  currentProject,
  trackErrors,
  waitForIntroEnd,
  waitForIntroStart,
  waitForSettled,
} from './helpers';

type SmallSnapshot = {
  left: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  title: { left: number; top: number; width: number; height: number };
  num: { left: number; top: number; width: number; height: number };
};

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
  return { ...field, rect, clientX: stage.x + field.x, clientY: stage.y + field.y };
}

async function beaconCenter(page: Page) {
  const box = await page.locator('.hc-beacon').boundingBox();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
}

async function panelBottomLeft(page: Page) {
  const box = await page.locator('.hc-card:not(.hc-card--hold) .hc-card__panel').boundingBox();
  return box ? { x: box.x, y: box.y + box.height } : null;
}

async function cursorScale(page: Page) {
  return page.evaluate(() => {
    const dot = document.querySelector('.cursor-dot');
    if (!dot) return null;
    const scale = getComputedStyle(dot).scale;
    return scale === 'none' ? 1 : Number(scale.split(' ')[0]);
  });
}

test('the small project card magnetises, fuses into a pointer-following card, and folds back outside the invisible circle', async ({ page }) => {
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
  const beaconBox = await beacon.boundingBox();
  if (!beaconBox) throw new Error('Small project card is not visible');
  const halfWidth = beaconBox.width / 2;
  const halfHeight = beaconBox.height / 2;
  const stageLeft = field.clientX - field.x;
  const stageTop = field.clientY - field.y;
  const expectedCenter = beaconCardCenter(field.rect, halfWidth, halfHeight);
  expect(
    Math.hypot(
      resting!.x - (stageLeft + expectedCenter.x),
      resting!.y - (stageTop + expectedCenter.y),
    ),
  ).toBeLessThan(2.5);

  // Near the card's left edge (70px away): magnetised, but not fused yet.
  await page.mouse.move(resting!.x - halfWidth - 70, resting!.y);
  await page.waitForTimeout(120);
  await expect(card).not.toHaveClass(/is-open/);
  await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'idle');
  const pulled = await beaconCenter(page);
  expect(pulled!.x).toBeLessThan(resting!.x - 1);
  expect(pulled!.x).toBeGreaterThan(resting!.x - 26);

  // Capture the small card's rendered box and text just before the fusion pointermove runs.
  await page.evaluate(() => {
    const w = window as unknown as { __lastSmallCardBox?: SmallSnapshot };
    w.__lastSmallCardBox = undefined;
    document.addEventListener(
      'pointermove',
      () => {
        const small = document.querySelector('.hc-beacon');
        if (!small) return;
        const box = small.getBoundingClientRect();
        const title = small.querySelector('.hc-beacon__title')!.getBoundingClientRect();
        const num = small.querySelector('.hc-beacon__num')!.getBoundingClientRect();
        w.__lastSmallCardBox = {
          left: box.left,
          top: box.top,
          bottom: box.bottom,
          width: box.width,
          height: box.height,
          title: { left: title.left, top: title.top, width: title.width, height: title.height },
          num: { left: num.left, top: num.top, width: num.width, height: num.height },
        };
      },
      { capture: true, once: true },
    );
  });

  // The pointer reaches the card's edge: small card + cursor merge into the big card.
  const fusePoint = { x: resting!.x - halfWidth - 20, y: resting!.y };
  await page.mouse.move(fusePoint.x, fusePoint.y);
  await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'fused');
  await expect(card).toHaveClass(/is-open/);
  await expect(card).toHaveAttribute('data-floating', '');
  await expect(card).toHaveAttribute('data-morph', '');
  await expect(beacon).toBeHidden();
  const smallCorner = await page.evaluate<SmallSnapshot | null>(
    () => (window as unknown as { __lastSmallCardBox?: SmallSnapshot }).__lastSmallCardBox ?? null,
  );
  expect(smallCorner).not.toBeNull();
  if (!smallCorner) throw new Error('Small-card snapshot was not captured');

  const animationStates = await card.evaluate((node) =>
    [...node.querySelectorAll<HTMLElement>('.hc-card__panel, .hc-card__thumb, .hc-card__title, .hc-card__num')].map(
      (element) => {
        const style = getComputedStyle(element);
        return {
          name: style.animationName,
          timing: style.animationTimingFunction,
          duration: style.animationDuration,
          delay: style.animationDelay,
        };
      },
    ),
  );
  expect(animationStates.map((state) => state.name)).toEqual([
    'hcCardExtend',
    'hcCardThumbReveal',
    'hcCardTitleMorph',
    'hcCardNumMorph',
  ]);
  const detailDuration = (INTRO_DURATION_MS * 0.5 * 0.4) / 1000;
  const baseDuration = detailDuration * 0.4;
  expect(animationStates[0].timing).toBe(EASE_SWIFT_CSS);
  expect(Number.parseFloat(animationStates[0].duration)).toBeCloseTo(baseDuration);
  expect(animationStates[0].delay).toBe('0s');
  for (const state of animationStates.slice(1)) {
    expect(state.timing).toBe(EASE_SWIFT_CSS);
    expect(Number.parseFloat(state.duration)).toBeCloseTo(detailDuration);
    expect(Number.parseFloat(state.delay)).toBeCloseTo(0);
  }

  // Freeze at t=0: the animated panel is exactly the small card, then it grows from there.
  await card.evaluate((node) => {
    node.getAnimations({ subtree: true }).forEach((animation) => {
      animation.pause();
      animation.currentTime = 0;
    });
  });
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  const frozenTitle = await card.locator('.hc-card__title').boundingBox();
  const frozenNum = await card.locator('.hc-card__num').boundingBox();
  if (!frozenTitle || !frozenNum) throw new Error('Morph text is not measurable');
  expect(Math.abs(frozenTitle.x - smallCorner.title.left)).toBeLessThan(2.5);
  expect(Math.abs(frozenTitle.y - smallCorner.title.top)).toBeLessThan(2.5);
  expect(Math.abs(frozenNum.x - smallCorner.num.left)).toBeLessThan(2.5);
  expect(Math.abs(frozenNum.y - smallCorner.num.top)).toBeLessThan(2.5);
  const clip = await card
    .locator('.hc-card__panel')
    .evaluate((panel) => getComputedStyle(panel).clipPath);
  const insets = clip.match(/[-\d.]+/g)?.map(Number) ?? [];
  expect(insets[0]).toBeCloseTo(225 - smallCorner.height, 0);
  expect(insets[1]).toBeCloseTo(363 - smallCorner.width, 0);
  await card.evaluate((node) => node.getAnimations({ subtree: true }).forEach((animation) => animation.play()));

  await expect.poll(async () => {
    const corner = await panelBottomLeft(page);
    return corner && smallCorner ? Math.hypot(corner.x - smallCorner.left, corner.y - smallCorner.bottom) : 999;
  }).toBeLessThan(4);
  expect(
    await page.locator('.hc-card:not(.hc-card--hold) .hc-card__panel').evaluate(
      (panel) => getComputedStyle(panel).transformOrigin,
    ),
  ).toBe('0px 225px');
  await expect.poll(() => cursorScale(page)).toBeLessThan(0.05);

  // Still inside the judgement circle (with room for the pointer-follow sway): the card follows.
  const insidePoint = { x: field.clientX + field.radius - 30, y: field.clientY };
  const cornerBefore = await panelBottomLeft(page);
  await page.mouse.move(insidePoint.x, insidePoint.y);
  await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'fused');
  await expect.poll(async () => {
    const corner = await panelBottomLeft(page);
    if (!corner || !cornerBefore) return false;
    return (
      Math.abs(corner.x - cornerBefore.x - (insidePoint.x - fusePoint.x)) < 2 &&
      Math.abs(corner.y - cornerBefore.y - (insidePoint.y - fusePoint.y)) < 2
    );
  }).toBe(true);

  // Leave the whole judgement area (circle plus the card's stay area, beyond its pull radius):
  // the card folds back into the small project card and the cursor returns.
  const fresh = await getField(page);
  await page.mouse.move(fresh.clientX, fresh.clientY - fresh.radius - 130);
  await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'idle');
  await expect(card).not.toHaveClass(/is-open/);
  await expect(card).not.toHaveAttribute('data-floating', '');
  await expect(beacon).toBeVisible();
  await expect.poll(() => cursorScale(page)).toBeGreaterThan(0.9);
  await expect.poll(async () => {
    const center = await beaconCenter(page);
    if (!center) return 999;
    const current = await getField(page);
    const left = current.clientX - current.x;
    const top = current.clientY - current.y;
    const expected = beaconCardCenter(current.rect, halfWidth, halfHeight);
    return Math.hypot(
      center.x - (left + expected.x),
      center.y - (top + expected.y),
    );
  }).toBeLessThan(4);

  expect(errors).toEqual([]);
});

test('clicking the pointer-following card opens its project page', async ({ page }) => {
  await loadCarousel(page);
  const beaconBox = await page.locator('.hc-beacon').boundingBox();
  if (!beaconBox) throw new Error('Small project card is not visible');
  const point = { x: beaconBox.x - 20, y: beaconBox.y + beaconBox.height / 2 };
  await page.mouse.move(point.x, point.y);
  await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'fused');
  const card = page.locator('.hc-card:not(.hc-card--hold)');
  await expect(card).toHaveClass(/is-open/);
  await card.locator('.hc-card__panel').evaluate(async (panel) => {
    await Promise.all(panel.getAnimations().map((animation) => animation.finished));
  });
  await page.mouse.click(point.x, point.y);
  await expect(page).toHaveURL(/\/work\/meeting-follow-up-agent\/$/);
});

test.describe('on a touch screen', () => {
  test.use({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });

  test('the current project shows the small card, and tapping it opens the anchored card', async ({ page }) => {
    const errors = trackErrors(page);
    await loadCarousel(page);
    expect(await currentProject(page)).toBe(1);
    const beacon = page.locator('.hc-beacon');
    await expect(beacon).toBeVisible();

    await beacon.tap();
    const card = page.locator('.hc-card:not(.hc-card--hold)');
    await expect(card).toHaveClass(/is-open/);
    await expect(card).toHaveAttribute('data-morph', '');
    expect(
      await card.locator('.hc-card__panel').evaluate((panel) => getComputedStyle(panel).animationName),
    ).toBe('hcCardExtend');
    await expect(card).not.toHaveAttribute('data-floating', '');
    await expect(page.locator('.hc-stage')).toHaveAttribute('data-beacon', 'idle');
    await expect(beacon).toBeHidden();
    expect(await currentProject(page)).toBe(1);
    expect(errors).toEqual([]);
  });
});
