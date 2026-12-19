import { expect, test } from '@playwright/test';

test.describe('prefetching in the static fallback', () => {
  test.use({ reducedMotion: 'reduce' });

  test('still prefetches page destinations after hydration', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.hc-stage')).toHaveAttribute('data-mode', 'static');

    await expect
      .poll(
        () =>
          page.evaluate(() =>
            performance
              .getEntriesByType('resource')
              .some((entry) => new URL(entry.name).pathname.startsWith('/work/')),
          ),
        { timeout: 10_000 },
      )
      .toBe(true);
  });
});
