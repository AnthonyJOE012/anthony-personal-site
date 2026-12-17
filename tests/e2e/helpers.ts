import type { Page } from '@playwright/test';

export interface IntroSpin {
  from: number;
  to: number;
  start: number;
  duration: number;
}

type DebugWindow = Window & {
  __hc?: {
    rig?: {
      value: number;
      target: number;
      velocity: number;
      introSpin: IntroSpin | null;
    };
  };
};

export async function rigState(page: Page) {
  return page.evaluate(() => {
    const rig = (window as unknown as DebugWindow).__hc?.rig;
    if (!rig) return null;
    return {
      value: rig.value,
      target: rig.target,
      velocity: rig.velocity,
      introSpin: rig.introSpin
        ? { ...rig.introSpin }
        : null,
    };
  });
}

/** Wait until the lazy 3D scene has announced its first rendered frame. */
export async function waitForSceneReady(page: Page) {
  await page.waitForFunction(
    () => Boolean((window as unknown as DebugWindow).__hc?.rig),
    undefined,
    { timeout: 15_000 },
  );
  await page.waitForSelector('.hc-stage[data-ready]', { state: 'attached', timeout: 15_000 });
}

export async function waitForIntroStart(page: Page) {
  await page.waitForFunction(
    () => Boolean((window as unknown as DebugWindow).__hc?.rig?.introSpin),
    undefined,
    { timeout: 15_000 },
  );
}

export async function waitForIntroEnd(page: Page) {
  await page.waitForFunction(
    () => {
      const rig = (window as unknown as DebugWindow).__hc?.rig;
      return (
        Boolean(rig) &&
        rig?.introSpin === null &&
        document.querySelector('main')?.getAttribute('data-home-intro') === null
      );
    },
    undefined,
    { timeout: 8_000 },
  );
}

export async function waitForSettled(page: Page) {
  await page.waitForFunction(
    () => {
      const rig = (window as unknown as DebugWindow).__hc?.rig;
      return (
        Boolean(rig) &&
        rig?.introSpin === null &&
        Math.abs(rig.value - rig.target) < 1e-9 &&
        Math.abs(rig.velocity) < 1e-6
      );
    },
    undefined,
    { timeout: 8_000 },
  );
}

export async function currentProject(page: Page) {
  const label = await page.locator('.hc-dot[aria-current="true"]').getAttribute('aria-label');
  return label ? Number(label.slice(0, 2)) : null;
}

export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

export async function textLayout(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('[class*="_run"]')]
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return `${rect.x.toFixed(1)},${rect.y.toFixed(1)},${rect.width.toFixed(1)},${element.textContent}`;
      })
      .join('|'),
  );
}
