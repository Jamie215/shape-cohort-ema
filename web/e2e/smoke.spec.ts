import { expect, Page, test } from '@playwright/test';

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

/** Answers every question, up to the last step's Submit button. */
async function answerAll(page: Page) {
  const steps = [
    ['Mild pain', 'Hands'],
    ['Good', 'Walking'],
    ['Good', 'A little'],
  ];
  for (const [i, [first, second]] of steps.entries()) {
    await page.getByRole('radio', { name: first, exact: true }).check();
    await page.getByRole('radio', { name: second, exact: true }).check();
    const last = i === steps.length - 1;
    const next = page.getByRole('button', {
      name: last ? 'Submit check-in' : 'Continue',
    });
    // The footer buttons stay reachable on a small screen.
    await expect(next).toBeInViewport();
    if (!last) await next.click();
  }
}

/** Opens a configuration on a clock that the test can move forward. */
async function openAt(page: Page, config: string, now: string) {
  await page.clock.install({ time: new Date(now) });
  await page.goto(`/e2e/host.html?config=${config}`);
}

test('complete a check-in, then change check-in times', async ({ page }) => {
  await page.goto(at('test-account', '2026-10-06T13:30'));
  await expect(page.getByText('Day 3 of 7')).toBeVisible();
  // The app's styles stay inside the app: the host heading is unchanged.
  await expect(page.getByRole('heading', { name: 'Portal' })).toHaveCSS(
    'font-size',
    '32px',
  );

  await page.getByRole('button', { name: /Start second check-in/ }).click();
  await answerAll(page);
  await page.getByRole('button', { name: 'Submit check-in' }).click();
  await expect(page.getByText('Check-in complete!')).toBeVisible();
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(page.getByText('6 of 21 check-ins this burst')).toBeVisible();

  await page.getByRole('button', { name: 'Profile' }).click();
  await page.getByLabel('Third check-in time').fill('21:00');
  await page.getByRole('button', { name: 'Save times' }).click();
  await expect(
    page.getByText('Check-in time preferences saved.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Home' }).click();
  await expect(page.getByText('9:00 PM', { exact: true })).toBeVisible();
  await expect(page.getByText('Next: third check-in at 9:00 PM')).toBeVisible();
});

test('the burst starts on the day of the first completed check-in', async ({
  page,
}) => {
  // Two days have passed without an answer, and it is still day 1.
  await openAt(page, 'burst-unanswered', '2026-10-06T13:30');
  await expect(page.getByText('Day 1 of 7')).toBeVisible();
  await page.getByRole('button', { name: /Start second check-in/ }).click();
  await answerAll(page);
  await page.getByRole('button', { name: 'Submit check-in' }).click();
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(page.getByText('1 of 21 check-ins this burst')).toBeVisible();
  // Home moves on by itself: next morning is day 2, first check-in open.
  await page.clock.runFor('19:00:00');
  await expect(page.getByText('Day 2 of 7')).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Start first check-in/ }),
  ).toBeVisible();
});

test('a check-in that closes while answering leads back to Home', async ({
  page,
}) => {
  await openAt(page, 'test-account', '2026-10-06T19:50');
  await page.getByRole('button', { name: /Start second check-in/ }).click();
  await answerAll(page);
  await page.clock.runFor('06:00'); // 19:56: it closed at 19:55
  await page.getByRole('button', { name: 'Submit check-in' }).click();
  await expect(page.getByRole('alert')).toContainText('were not saved');
  const home = page.getByRole('button', { name: 'Back to Home' });
  await expect(home).toBeInViewport();
  await home.click();
  await expect(page.getByText('Next: third check-in at 8:00 PM')).toBeVisible();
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

// The app is at least one screen tall, so on a short screen the tab bar sits
// at the bottom of the phone rather than halfway up (see --se-min-height).
test.describe('screen height', () => {
  const sizes = [
    { name: 'small phone', width: 375, height: 667 },
    { name: 'tall phone', width: 412, height: 915 },
    { name: 'landscape', width: 844, height: 390 },
    { name: 'desktop', width: 1280, height: 800 },
  ];

  /** Distance from the tab bar's bottom edge to the screen's bottom edge. */
  async function gapBelowTabs(page: Page) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const box = await page.locator('.se-tabs').boundingBox();
    const height = await page.evaluate(() => window.innerHeight);
    return height - (box!.y + box!.height);
  }

  async function openHome(page: Page, hostCss?: (header: number) => string) {
    await page.goto(at('test-account', '2026-10-06T13:30'));
    await expect(page.getByText('Day 3 of 7')).toBeVisible();
    if (hostCss) {
      const header = await page
        .locator('.portal-header')
        .evaluate((el) => el.getBoundingClientRect().height);
      await page.addStyleTag({ content: hostCss(header) });
    }
  }

  for (const size of sizes)
    test(`tab bar reaches the bottom: ${size.name}`, async ({ page }) => {
      await page.setViewportSize(size);
      await openHome(page);
      expect(Math.abs(await gapBelowTabs(page))).toBeLessThanOrEqual(1);
    });

  test('a host offset for its header fits the app below it', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await openHome(
      page,
      (header) => `#ema { --se-min-height: calc(100svh - ${header}px); }`,
    );
    // Header plus app fill the screen exactly: no scrolling to reach the tabs.
    const extra = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    expect(extra).toBeLessThanOrEqual(1);
    expect(Math.abs(await gapBelowTabs(page))).toBeLessThanOrEqual(1);
  });

  test('a host can turn the minimum off', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await openHome(page, () => '#ema { --se-min-height: auto; }');
    expect(await gapBelowTabs(page)).toBeGreaterThan(50);
  });

  test('long content scrolls and the tab bar never covers it', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openHome(page);
    await page.getByRole('button', { name: 'Help' }).click();
    const tabs = page.locator('.se-tabs');
    await expect(tabs).toBeInViewport();
    const last = page.getByText(/Your Profile has your reminder/);
    await last.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const text = (await last.boundingBox())!;
    const bar = (await tabs.boundingBox())!;
    expect(text.y + text.height).toBeLessThanOrEqual(bar.y);
  });
});
