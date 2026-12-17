import { expect, test } from '@playwright/test';
import { trackErrors } from './helpers';

const routes = [
  ['/', ['hello,', 'I’m anthony!', 'about', 'work', 'craft', 'contact']],
  ['/about/', ['I’m Anthony', 'design student']],
  ['/work/', ['Meeting Follow-up Agent', 'AI Shopping Agent', 'Live Task List']],
  ['/work/meeting-follow-up-agent/', ['Meeting', 'Follow-up', 'Agent', 'Self-initiated', '6 weeks']],
  ['/work/ai-shopping-agent/', ['AI', 'Shopping']],
  ['/work/live-task-list/', ['Live', 'Task', 'List']],
  ['/craft/', ['Undo send button', 'input']],
  ['/contact/', ['email', 'linkedin', 'github', 'behance']],
  ['/zh/', ['你好，', '邹中平', '关于我', '作品', '小实验', '联系我']],
  ['/zh/about/', ['你好！我叫邹中平', '南昌航空大学']],
  ['/zh/work/', ['会后跟进 Agent', 'AI 购物 Agent', '实时任务清单']],
  ['/zh/work/meeting-follow-up-agent/', ['Meeting', 'Follow-up', 'Agent', '项目类型', '自发项目']],
  ['/zh/work/ai-shopping-agent/', ['AI', 'Shopping', '02']],
  ['/zh/work/live-task-list/', ['Live', 'Task', 'List', '03']],
  ['/zh/craft/', ['撤回发送按钮', '输入框', '下拉选择']],
  ['/zh/contact/', ['email', 'linkedin', 'github', 'behance']],
] as const;

test.describe('all routes and both type scales', () => {
  test.setTimeout(180_000);

  for (const [name, width, height] of [
    ['desktop', 1440, 900],
    ['phone', 402, 874],
  ] as const) {
    test(`${name}: every route renders its expected content without browser errors`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.setViewportSize({ width, height });

      for (const [route, expected] of routes) {
        await page.goto(route, { waitUntil: 'load' });
        await expect(page.locator('body')).toContainText(expected[0]);
        const body = await page.locator('body').innerText();
        expect(body, route).toContain(expected[1]);
        for (const needle of expected.slice(2)) expect(body, route).toContain(needle);
        expect(await page.evaluate(() => window.innerWidth), route).toBe(width);
        expect(errors, route).toEqual([]);
      }
      expect(errors).toEqual([]);
    });
  }
});
