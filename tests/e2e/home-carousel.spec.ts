import { expect, test } from '@playwright/test';
import { projectTheta, wrap } from '../../src/components/carousel/rig';
import {
  currentProject,
  rigState,
  trackErrors,
  waitForIntroEnd,
  waitForIntroStart,
  waitForSettled,
} from './helpers';

test('arrow navigation walks 01 → 12 → 01 in clockwise 30° steps and lands back at the starting angle', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/?hc-debug', { waitUntil: 'domcontentloaded' });
  await waitForIntroStart(page);
  await waitForIntroEnd(page);
  await waitForSettled(page);

  expect(await currentProject(page)).toBe(1);
  const startAngle = (await rigState(page))!.target;

  for (let step = 1; step <= 12; step++) {
    const before = (await rigState(page))!.target;
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => currentProject(page)).toBe(step === 12 ? 1 : step + 1);
    await waitForSettled(page);
    const stepAngle = (await rigState(page))!.target - before;
    expect(stepAngle).toBeCloseTo(-Math.PI / 6, 3);
  }
  const afterOneForwardLoop = (await rigState(page))!.target;
  expect(afterOneForwardLoop - startAngle).toBeCloseTo(-Math.PI * 2, 3);

  for (let step = 1; step <= 12; step++) {
    const before = (await rigState(page))!.target;
    await page.keyboard.press('ArrowLeft');
    const expected = 13 - step;
    await expect.poll(() => currentProject(page)).toBe(expected);
    await waitForSettled(page);
    expect((await rigState(page))!.target - before).toBeCloseTo(Math.PI / 6, 3);
  }
  expect((await rigState(page))!.target).toBeCloseTo(startAngle, 3);

  expect(errors).toEqual([]);
});

test('clicking the last and first dots lands on the requested angle across the seam', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/?hc-debug', { waitUntil: 'domcontentloaded' });
  await waitForIntroStart(page);
  await waitForIntroEnd(page);
  await waitForSettled(page);
  const dots = page.locator('.hc-dot');
  await dots.nth(11).click();
  await expect.poll(() => currentProject(page)).toBe(12);
  await waitForSettled(page);
  expect(Math.abs(wrap((await rigState(page))!.value - projectTheta[11]))).toBeLessThan(1e-4);

  await dots.nth(0).click();
  await expect.poll(() => currentProject(page)).toBe(1);
  await waitForSettled(page);
  expect(Math.abs(wrap((await rigState(page))!.value - projectTheta[0]))).toBeLessThan(1e-4);

  expect(errors).toEqual([]);
});

test('wheel down turns to the next project clockwise', async ({ page }) => {
  await page.goto('/?hc-debug', { waitUntil: 'domcontentloaded' });
  await waitForIntroStart(page);
  await waitForIntroEnd(page);
  await waitForSettled(page);
  const start = (await rigState(page))!.target;
  const stage = await page.locator('.hc-stage').boundingBox();
  if (!stage) throw new Error('Carousel stage is not visible');
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height * 0.98);
  await page.mouse.wheel(0, 100);
  await expect.poll(() => currentProject(page)).toBe(2);
  await waitForSettled(page);
  expect((await rigState(page))!.target - start).toBeCloseTo(-Math.PI / 6, 3);
});

test('the current project is a PDF-style mini card while the top progress dots stay black', async ({ page }) => {
  await page.goto('/?hc-debug', { waitUntil: 'domcontentloaded' });
  await waitForIntroStart(page);
  await waitForIntroEnd(page);
  await waitForSettled(page);
  expect(await page.locator('.hc-dot').count()).toBe(12);
  expect(await page.locator('.hc-dot').evaluateAll((dots) => dots.map((dot) => dot.getAttribute('aria-label')))).toEqual([
    '01 Meeting Follow-up Agent',
    '02 AI Shopping Agent',
    '03 Live Task List',
    '04 Coming soon',
    '05 Coming soon',
    '06 Coming soon',
    '07 Coming soon',
    '08 Coming soon',
    '09 Coming soon',
    '10 Coming soon',
    '11 Coming soon',
    '12 Coming soon',
  ]);
  const colors = await page.evaluate(() =>
    [...document.querySelectorAll('.hc-dot')].map(
      (dot) => getComputedStyle(dot, '::before').backgroundColor,
    ),
  );
  expect(colors).toEqual(Array(12).fill('rgb(0, 0, 0)'));
  await expect(page.locator('.hc-dot[aria-current="true"] .hc-dot__label')).toHaveCount(0);
  const beacon = page.locator('.hc-beacon');
  const box = await beacon.boundingBox();
  if (!box) throw new Error('Project mini card is not visible');
  expect(box.width).toBeCloseTo(197, 0);
  expect(box.height).toBeCloseTo(93, 0);
  expect(await page.locator('.hc-beacon__title').textContent()).toBe('Meeting\nFollow-up\nAgent');
  expect(await page.locator('.hc-beacon__num').textContent()).toBe('01');
  expect(await beacon.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(
    'rgba(255, 255, 255, 0.99)',
  );
  expect(await beacon.evaluate((node) => getComputedStyle(node).boxShadow)).not.toBe('none');
  expect(
    await page.locator('.hc-card:not(.hc-card--hold) .hc-card__panel').evaluate(
      (node) => getComputedStyle(node).boxShadow,
    ),
  ).not.toBe('none');

  await page.keyboard.press('ArrowRight');
  await expect.poll(() => currentProject(page)).toBe(2);
  await expect.poll(() => page.locator('.hc-beacon__title').textContent()).toBe('AI\nShopping\nAgent');
  expect(await page.locator('.hc-beacon__num').textContent()).toBe('02');

  await page.locator('.hc-dot').nth(7).click();
  await expect.poll(() => currentProject(page)).toBe(8);
  await waitForSettled(page);
  await expect.poll(() => page.locator('.hc-beacon__title').textContent()).toBe('Coming soon');
  expect(await page.locator('.hc-beacon__num').textContent()).toBe('08');
});

test.describe('the twelve-dot layout on a phone', () => {
  test.use({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });

  for (const path of ['/', '/zh/']) {
    test(`${path}: static titles follow each dot within the page margins`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      await expect(page.locator('.hc-stage')).toHaveAttribute('data-mode', 'static');
      const dots = page.locator('.hc-dot');
      for (let i = 0; i < 12; i++) {
        const dot = dots.nth(i);
        await dot.tap();
        await expect(dot).toHaveAttribute('aria-current', 'true');
        const label = dot.locator('.hc-dot__label');
        await expect(label).toBeVisible();
        const box = (await label.boundingBox())!;
        const button = (await dot.boundingBox())!;
        const centered = button.x + (button.width - box.width) / 2;
        expect(box.x).toBeCloseTo(Math.max(26, Math.min(centered, 402 - 26 - box.width)), 1);
        expect(box.y).toBeGreaterThan(button.y + button.height);
        expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      }
    });
  }

  test('the dots sit below the carousel and the whole group moves up', async ({ page }) => {
    await page.goto('/?hc-debug', { waitUntil: 'domcontentloaded' });
    await waitForIntroStart(page);
    await waitForIntroEnd(page);
    await waitForSettled(page);
    expect(await page.locator('.hc-dot').count()).toBe(12);
    const stage = await page.locator('.hc-stage').boundingBox();
    const dots = await page.locator('.hc-dots').boundingBox();
    if (!stage || !dots) throw new Error('Carousel layout is not ready');
    expect(dots.y).toBeGreaterThan(stage.y + stage.height);
    expect(stage.y).toBeLessThan(418);
    expect(dots.y + dots.height).toBeLessThan(659);
    expect(dots.x).toBeGreaterThanOrEqual(0);
    expect(dots.x + dots.width).toBeLessThanOrEqual(402);
    expect(Math.abs(dots.x + dots.width / 2 - 201)).toBeLessThan(1);
  });
});
