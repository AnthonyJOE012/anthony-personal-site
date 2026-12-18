import { expect, test } from '@playwright/test';
import { currentProject, trackErrors, waitForIntroEnd, waitForIntroStart } from './helpers';

test('the twelve dots pulse left to right while the 3D scene loads, then return to normal', async ({ page }) => {
  const errors = trackErrors(page);
  let releaseScene!: () => void;
  const sceneGate = new Promise<void>((resolve) => {
    releaseScene = resolve;
  });
  await page.route('**/scene-cache/**', async (route) => {
    await sceneGate;
    await route.continue();
  });

  try {
    await page.goto('/?hc-debug', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.hc-stage')).toHaveAttribute('data-mode', '3d');
    await expect(page.locator('.hc-dots')).toHaveAttribute('data-loading', '');
    await expect(page.locator('.hc-dots')).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('.hc-stage')).not.toHaveAttribute('data-ready', '');

    expect(await currentProject(page)).toBe(1);
    const dots = await page.locator('.hc-dots').evaluate((nav) => {
      return [...nav.querySelectorAll<HTMLButtonElement>('.hc-dot')].map((dot, index) => {
        const style = getComputedStyle(dot, '::before');
        return {
          index,
          disabled: dot.disabled,
          animationName: style.animationName,
          duration: style.animationDuration,
          delay: style.animationDelay,
          timing: style.animationTimingFunction,
          width: style.width,
          height: style.height,
        };
      });
    });
    expect(dots).toHaveLength(12);
    expect(dots.every((dot) => dot.disabled)).toBe(true);
    expect(dots.map((dot) => dot.animationName)).toEqual(Array(12).fill('hcDotLoading'));
    expect(dots.map((dot) => dot.duration)).toEqual(Array(12).fill('1.2s'));
    expect(dots.map((dot) => dot.timing)).toEqual(Array(12).fill('ease-in-out'));
    expect(dots.map((dot) => dot.width)).toEqual(Array(12).fill('10px'));
    expect(dots.map((dot) => dot.height)).toEqual(Array(12).fill('10px'));
    dots.forEach((dot, index) => {
      expect(Number.parseFloat(dot.delay)).toBeCloseTo(index * 0.1, 2);
    });
  } finally {
    releaseScene();
  }

  await expect(page.locator('.hc-stage')).toHaveAttribute('data-ready', '');
  await expect(page.locator('.hc-dots')).not.toHaveAttribute('data-loading', '');
  expect(await page.locator('.hc-dots').getAttribute('aria-busy')).toBeNull();
  await expect(page.locator('.hc-dot').first()).toBeEnabled();
  expect(await currentProject(page)).toBe(1);
  expect(
    await page.locator('.hc-dot').first().evaluate((dot) => getComputedStyle(dot, '::before').animationName),
  ).toBe('none');

  await waitForIntroStart(page);
  await waitForIntroEnd(page);
  expect(errors).toEqual([]);
});
