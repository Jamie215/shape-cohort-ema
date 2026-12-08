import { expect, test } from '@playwright/test';

const at = (config: string, now: string) =>
  `/e2e/host.html?config=${config}&now=${now}`;

// Script errors and console errors collected during each test.
let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
});

test.afterEach(async ({ page }) => {
  expect(problems).toEqual([]);
  // Nothing may be wider than the phone screen.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('complete a check-in, then change check-in times', async ({ page }) => {
  await page.goto(at('test-account', '2026-10-06T13:30'));
  await expect(page.getByText('Day 3 of 7')).toBeVisible();
  // The app's styles stay inside the app: the host heading is unchanged.
  await expect(page.getByRole('heading', { name: 'Portal' })).toHaveCSS(
    'font-size',
    '32px',
  );

  await page.getByRole('button', { name: /Start second check-in/ }).click();
  const steps = [
    ['Mild pain', 'Hands'],
    ['Good', 'Walking'],
    ['Good', 'A little'],
  ];
  for (const [i, [first, second]] of steps.entries()) {
    await page.getByRole('radio', { name: first, exact: true }).check();
    await page.getByRole('radio', { name: second, exact: true }).check();
    const next = page.getByRole('button', {
      name: i === steps.length - 1 ? 'Submit check-in' : 'Continue',
    });
    // The footer buttons stay reachable on a small screen.
    await expect(next).toBeInViewport();
    await next.click();
  }
  await expect(page.getByText('Check-in complete!')).toBeVisible();
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(
    page.getByText('6 of 21 check-ins completed so far'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Profile' }).click();
  await page.getByLabel('Third check-in time').fill('21:00');
  await page.getByRole('button', { name: 'Save times' }).click();
  await expect(
    page.getByText('Check-in time preferences saved.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Home' }).click();
  await expect(page.getByText('9:00 PM')).toBeVisible();
});

test('overnight schedule shows the next calendar day', async ({ page }) => {
  await page.goto(at('overnight-schedule', '2026-10-06T23:00'));
  await expect(page.getByText('Day 2 of 7')).toBeVisible();
  await expect(page.getByText(/2:00 AM, \w{3}/)).toBeVisible();
});

test('touch targets are at least 44 px tall', async ({ page }) => {
  await page.goto(at('test-account', '2026-10-06T13:30'));
  await expect(page.getByText('Day 3 of 7')).toBeVisible();
  const small = await page
    .locator('.shape-ema button:visible')
    .evaluateAll((buttons) =>
      buttons
        .filter((b) => b.getBoundingClientRect().height < 44)
        .map((b) => b.textContent),
    );
  expect(small).toEqual([]);
});

test('day-1 card leads to the Help tab', async ({ page }) => {
  await page.goto(at('burst-not-started', '2026-10-06T13:30'));
  await page.getByRole('button', { name: 'Open the study guide' }).click();
  await expect(page.getByRole('heading', { name: 'Help' })).toBeVisible();
  // The tab bar stays, so Home is one tap away.
  await page.getByRole('button', { name: 'Home' }).click();
  await expect(page.getByText('New to the study?')).toBeVisible();
});
