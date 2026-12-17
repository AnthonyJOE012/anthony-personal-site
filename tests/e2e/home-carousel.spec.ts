import { expect, test } from '@playwright/test';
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
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => currentProject(page)).toBe(step === 6 ? 7 : step === 7 ? 1 : step + 1);
    await waitForSettled(page);
  }
  const afterOneForwardLoop = (await rigState(page))!.target;
  expect(afterOneForwardLoop - startAngle).toBeCloseTo(Math.PI * 2, 3);

  for (let step = 1; step <= 7; step++) {
    await page.keyboard.press('ArrowLeft');
    const expected = step === 1 ? 7 : step === 7 ? 1 : 8 - step;
    await expect.poll(() => currentProject(page)).toBe(expected);
    await waitForSettled(page);
  }
  expect((await rigState(page))!.target).toBeCloseTo(startAngle, 3);

  expect(errors).toEqual([]);
});

test('clicking the last and first dots crosses the seam without jumping', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/?hc-debug', { waitUntil: 'domcontentloaded' });
  await waitForIntroStart(page);
  await waitForIntroEnd(page);
  await waitForSettled(page);
  const startAngle = (await rigState(page))!.value;

  const dots = page.locator('.hc-dot');
  await dots.nth(6).click();
  await expect.poll(() => currentProject(page)).toBe(7);
  await waitForSettled(page);
  expect((await rigState(page))!.value).toBeCloseTo(startAngle - Math.PI / 6, 3);

  await dots.nth(0).click();
  await expect.poll(() => currentProject(page)).toBe(1);
  await waitForSettled(page);
  expect((await rigState(page))!.value).toBeCloseTo(startAngle, 3);

  expect(errors).toEqual([]);
});
