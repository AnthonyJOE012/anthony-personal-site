import { expect, test } from '@playwright/test';
import { trackErrors, waitForIntroEnd, waitForIntroStart, waitForSettled } from './helpers';

test('a hovered link fills its glyphs deep red from the pointer point, with no block behind it', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/about/', { waitUntil: 'domcontentloaded' });
  const link = page.locator('.link').first();
  await link.waitFor();
  await page.mouse.move(1, 1);

  const before = await link.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      beforeContent: getComputedStyle(element, '::before').content,
      animationName: style.animationName,
      reveal: style.getPropertyValue('--link-reveal').trim(),
      clip: style.backgroundClip || style.getPropertyValue('-webkit-background-clip'),
      backgroundColor: style.backgroundColor,
    };
  });
  expect(before.beforeContent).toBe('none');
  expect(before.animationName).toBe('none');
  expect(before.reveal).toBe('0%');
  expect(before.clip).toBe('text');
  expect(before.backgroundColor).toBe('rgba(0, 0, 0, 0)');

  const box = await link.boundingBox();
  if (!box) throw new Error('Link is not visible');
  const point = { x: box.x + box.width * 0.2, y: box.y + box.height * 0.65 };
  await page.mouse.move(point.x, point.y);
  await expect
    .poll(() => link.evaluate((element) => element.style.getPropertyValue('--link-origin-x')))
    .not.toBe('');

  const started = await link.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      originX: Number.parseFloat(style.getPropertyValue('--link-origin-x')),
      originY: Number.parseFloat(style.getPropertyValue('--link-origin-y')),
      animationName: style.animationName,
      duration: style.animationDuration,
      backgroundImage: style.backgroundImage,
    };
  });
  expect(started.originX).toBeCloseTo(point.x - box.x, 1);
  expect(started.originY).toBeCloseTo(point.y - box.y, 1);
  expect(started.animationName).toBe('linkInkReveal');
  expect(started.duration).toBe('0.5s');
  expect(started.backgroundImage).toContain('radial-gradient');
  expect(started.backgroundImage).toContain('rgb(92, 0, 0)');

  await expect
    .poll(() => link.evaluate((element) => getComputedStyle(element).getPropertyValue('--link-reveal').trim()))
    .toBe('100%');

  await page.mouse.move(1, 1);
  await expect
    .poll(() => link.evaluate((element) => getComputedStyle(element).getPropertyValue('--link-reveal').trim()))
    .toBe('0%');
  expect(await link.evaluate((element) => element.style.getPropertyValue('--link-origin-x'))).toBe('');

  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.classList.contains('link'))).toBe(true);
  expect(
    await page.evaluate(() => {
      const active = document.activeElement;
      return active ? getComputedStyle(active).animationName : null;
    }),
  ).toBe('linkInkReveal');

  expect(errors).toEqual([]);
});

test('the hello greeting is a link with the same reveal and clicking it reloads the page', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/?hc-debug', { waitUntil: 'domcontentloaded' });
  await waitForIntroStart(page);
  await waitForIntroEnd(page);
  await waitForSettled(page);

  const greeting = page.locator('h1 a.link');
  await expect(greeting).toHaveCount(1);
  await expect(greeting).toHaveAttribute('href', '/');
  await expect(greeting).toContainText('hello,');
  await expect(greeting).toContainText('anthony!');

  await page.mouse.move(1, 1);
  const box = await greeting.boundingBox();
  if (!box) throw new Error('Greeting link is not visible');
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.65);
  await expect
    .poll(() => greeting.evaluate((element) => getComputedStyle(element).animationName))
    .toBe('linkInkReveal');
  await expect
    .poll(() => greeting.evaluate((element) => getComputedStyle(element).getPropertyValue('--link-reveal').trim()))
    .toBe('100%');

  const beforeReload = await page.evaluate(() => {
    (window as unknown as { __beforeReload?: number }).__beforeReload = performance.timeOrigin;
    return performance.timeOrigin;
  });
  await Promise.all([page.waitForEvent('load'), greeting.click()]);
  expect(await page.evaluate(() => (window as unknown as { __beforeReload?: number }).__beforeReload)).toBeUndefined();
  expect(await page.evaluate(() => performance.timeOrigin)).not.toBe(beforeReload);

  await expect(page.locator('h1 a.link')).toHaveCount(1);
  expect(errors).toEqual([]);
});
