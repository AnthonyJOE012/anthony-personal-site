import { expect, test } from '@playwright/test';
import {
  rigState,
  trackErrors,
  waitForIntroEnd,
  waitForIntroStart,
} from './helpers';

type CssAnimation = Animation & { animationName?: string };

test('the opening starts text and turntable together, turns once, and replays on reload', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/?hc-debug', { waitUntil: 'domcontentloaded' });
  await waitForIntroStart(page);
  await expect(page.locator('main')).toHaveAttribute('data-home-intro', 'play');

  const snapshot = await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    const rig = (window as unknown as {
      __hc?: { rig?: { introSpin?: { from: number; to: number; start: number; duration: number } | null } };
    }).__hc?.rig;
    const animations = document.getAnimations().filter((animation) =>
      /introReveal/i.test((animation as CssAnimation).animationName || ''),
    );
    const targets = [
      ...document.querySelectorAll('[class*="_introTarget"], .hc-beacon__inner'),
    ];
    return {
      animationCount: animations.length,
      starts: animations.map((animation) => Number(animation.startTime)),
      durations: targets.map((element) => getComputedStyle(element).animationDuration),
      delays: targets.map((element) => getComputedStyle(element).animationDelay),
      easings: targets.map((element) => getComputedStyle(element).animationTimingFunction),
      beaconOpacity: Number(getComputedStyle(document.querySelector('.hc-beacon')!).opacity),
      spin: rig?.introSpin ? { ...rig.introSpin } : null,
    };
  });

  expect(snapshot.animationCount).toBe(8);
  expect(snapshot.durations).toEqual(Array(8).fill('1.4s'));
  expect(snapshot.delays).toEqual(Array(8).fill('0s'));
  expect(new Set(snapshot.easings).size).toBe(1);
  expect(snapshot.beaconOpacity).toBeGreaterThan(0.9);
  expect(snapshot.spin).not.toBeNull();
  expect(snapshot.spin!.duration).toBe(1400);
  expect(snapshot.spin!.from).toBeCloseTo(Math.PI / 2, 5);
  expect(snapshot.spin!.to - snapshot.spin!.from).toBeCloseTo(-Math.PI * 2, 4);
  expect(Math.max(...snapshot.starts.map((start) => Math.abs(start! - snapshot.spin!.start)))).toBeLessThan(50);

  await waitForIntroEnd(page);
  const finalState = await rigState(page);
  expect(finalState!.value).toBeCloseTo(snapshot.spin!.to, 3);
  expect(finalState!.value).toBeCloseTo(finalState!.target, 3);
  expect(await page.locator('main').getAttribute('data-home-intro')).toBeNull();

  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForIntroStart(page);
  await waitForIntroEnd(page);
  const reloaded = await rigState(page);
  expect(reloaded!.value).toBeCloseTo(snapshot.spin!.to, 3);

  expect(errors).toEqual([]);
});

test.describe('with prefers-reduced-motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('skips the opening and keeps the static carousel', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.hc-stage')).toHaveAttribute('data-mode', 'static');
    await expect(page.locator('.hc-dots')).not.toHaveAttribute('data-loading', '');
    await expect(page.locator('.hc-dot[aria-current="true"] .hc-dot__label-inner')).toHaveText(
      'Meeting Follow-up Agent',
    );
    await expect(page.locator('.hc-beacon')).toHaveCount(0);
    expect(await page.locator('main').getAttribute('data-home-intro')).toBeNull();
    expect(
      await page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((animation) => /introReveal/i.test((animation as CssAnimation).animationName || '')).length,
      ),
    ).toBe(0);
    expect(errors).toEqual([]);
  });
});
