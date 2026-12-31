import { expect, test } from '@playwright/test';
import { trackErrors } from './helpers';

for (const viewport of [{ width: 402, height: 874 }, { width: 1920, height: 1080 }]) {
  test(`back links share the arrow and line box at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/work/');
    const english = page.getByRole('link', { name: '< back', exact: true });
    const reference = (await english.boundingBox())!;
    const size = await english.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

    await page.goto('/zh/work/');
    const chinese = page.getByRole('link', { name: '< 返回', exact: true });
    await expect(chinese).toHaveCSS('font-size', `${size}px`);
    const box = (await chinese.boundingBox())!;
    expect(box.x).toBeCloseTo(reference.x, 1);
    expect(box.y).toBeCloseTo(reference.y, 1);
    expect(box.height).toBeCloseTo(reference.height, 1);
    const label = chinese.getByText('返回', { exact: true });
    await expect(label).toBeVisible();
    expect(await label.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeCloseTo(size * 0.8);
  });
}

const languages = [
  {
    path: '/craft/',
    menuButton: 'command menu',
    title: 'Command menu',
    placeholder: 'Search pages, projects, actions…',
    actions: 'actions',
    copyEmail: 'copy email',
  },
  {
    path: '/zh/craft/',
    menuButton: '命令菜单',
    title: '命令菜单',
    placeholder: '搜索页面、项目、操作…',
    actions: '操作',
    copyEmail: '复制邮箱',
  },
] as const;

for (const language of languages) {
  test(`${language.title}: command menu uses the shared UI copy`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(language.path, { waitUntil: 'load' });
    await page.getByRole('button', { name: language.menuButton, exact: true }).click();

    const dialog = page.getByRole('dialog', { name: language.title });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByPlaceholder(language.placeholder)).toBeFocused();
    await expect(dialog.getByText(language.actions, { exact: true })).toBeVisible();
    await expect(dialog.getByText(language.copyEmail, { exact: true })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('the command menu still navigates after the UI copy move', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/craft/', { waitUntil: 'load' });
  await page.getByRole('button', { name: 'command menu', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Command menu' });
  await dialog.getByPlaceholder('Search pages, projects, actions…').fill('contact');
  await dialog.getByRole('option', { name: 'contact', exact: true }).click();
  await expect(page).toHaveURL(/\/contact\/$/);
  expect(errors).toEqual([]);
});

for (const language of [
  { path: '/contact/', title: 'click to copy', copied: 'copied, on your clipboard' },
  { path: '/zh/contact/', title: '点一下复制', copied: '已复制到剪贴板' },
] as const) {
  test(`${language.path}: copying an email keeps its localized feedback`, async ({ page, context }) => {
    const errors = trackErrors(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(language.path, { waitUntil: 'load' });

    const button = page.getByRole('button', { name: 'email', exact: true });
    await expect(button).toHaveAttribute('title', language.title);
    await button.click();
    await expect(page.getByText(language.copied, { exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('anjoebrand@gmail.com');
    expect(errors).toEqual([]);
  });
}
