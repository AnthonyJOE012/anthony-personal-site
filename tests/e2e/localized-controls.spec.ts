import { expect, test } from '@playwright/test';
import { trackErrors } from './helpers';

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
