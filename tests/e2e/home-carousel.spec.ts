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

test('arrow navigation walks 01 → 07 → 01 and lands back at the starting angle', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/?hc-debug', { waitUntil: 'domcontentloaded' });
  await waitForIntroStart(page);
  await waitForIntroEnd(page);
  await waitForSettled(page);

  expect(await currentProject(page)).toBe(1);
  const startAngle = (await rigState(page))!.target;

  for (let step = 1; step <= 7; step++) {
    const before = (await rigState(page))!.target;
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => currentProject(page)).toBe(step === 6 ? 7 : step === 7 ? 1 : step + 1);
    await waitForSettled(page);
    const stepAngle = (await rigState(page))!.target - before;
    expect(stepAngle).toBeCloseTo(step === 7 ? -Math.PI : -Math.PI / 6, 3);
  }
  const afterOneForwardLoop = (await rigState(page))!.target;
  expect(afterOneForwardLoop - startAngle).toBeCloseTo(-Math.PI * 2, 3);

  for (let step = 1; step <= 7; step++) {
    const before = (await rigState(page))!.target;
    await page.keyboard.press('ArrowLeft');
    const expected = step === 1 ? 7 : step === 7 ? 1 : 8 - step;
    await expect.poll(() => currentProject(page)).toBe(expected);
    await waitForSettled(page);
    expect((await rigState(page))!.target - before).toBeCloseTo(step === 1 ? Math.PI : Math.PI / 6, 3);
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
  await dots.nth(6).click();
  await expect.poll(() => currentProject(page)).toBe(7);
  await waitForSettled(page);
  expect(Math.abs(wrap((await rigState(page))!.value - projectTheta[6]))).toBeLessThan(1e-4);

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
