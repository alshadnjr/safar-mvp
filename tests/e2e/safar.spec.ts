import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Map backgrounds come from the internet; the tests do not depend on them.
  await page.route(/tile\.openstreetmap|arcgisonline|api\.tomtom\.com\/map/, (r) => r.abort());
});
const openSample = async (page: Page): Promise<void> => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open the sample trip' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mysuru' })).toBeVisible();
};
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Trip' }).getByRole('link', { name }).click();
const rehearse = async (page: Page, from: number): Promise<void> => {
  await tab(page, 'Weather');
  await page.getByRole('combobox', { name: 'Day' }).selectOption({ label: 'Day 1' });
  await page.getByLabel(/Three hours of rain/).fill(String(from));
};
const noOverflow = async (page: Page): Promise<void> => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
};

test('landing demo flags the wet stop and fixes the day', async ({ page }) => {
  await page.goto('/');
  const demo = page.getByRole('region', { name: /move the rain/i });
  await expect(demo.getByText('Karanji Lake would get wet.')).toBeVisible();
  await demo.getByRole('button', { name: 'Fix this day' }).click();
  await expect(demo.getByText(/Karanji Lake moves to/)).toBeVisible();
  await demo.getByRole('slider').fill('9');
  await expect(demo.getByText('Every outdoor stop stays dry.')).toBeVisible();
});

test('plans a trip by answering five questions', async ({ page }) => {
  await page.goto('/new');
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await page.getByRole('combobox', { name: 'Destination' }).fill('mysu');
  await expect(page.getByRole('option')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page.getByText(/mapped places around Mysuru/)).toBeVisible();
  for (const heading of ['When?', 'Who is going, and how fast?', 'What can you spend?', 'What do you enjoy?']) {
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeFocused();
  }
  await page.getByRole('checkbox', { name: 'History' }).check();
  await page.getByRole('button', { name: 'Build the plan' }).click();
  await expect(page).toHaveURL(/\/trip\/\w+/);
  await expect(page.getByText('Planned from map data.', { exact: false }).first()).toBeVisible();
  await expect(page.locator('.stops > li')).toHaveCount(5);
  await page.reload();
  await expect(page.locator('.stops > li')).toHaveCount(5);
  await noOverflow(page);
});

test('an unknown town is reported, not replaced', async ({ page }) => {
  await page.goto('/new');
  await page.getByRole('combobox').fill('zzzzqq');
  await expect(page.getByText('No town called "zzzzqq"', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();
});

test('a rain rehearsal offers a trade, applies it and undoes it', async ({ page }) => {
  await openSample(page);
  await rehearse(page, 14);
  await expect(page.getByText('This rain is made up', { exact: false })).toBeVisible();
  await tab(page, 'Plan');
  await page.getByRole('button', { name: 'Trade times for Karanji Lake' }).click();
  await expect(page.getByRole('heading', { name: /under the rain/ })).toHaveCount(0);
  await expect(page.locator('.stops > li').first()).toContainText('Karanji Lake');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.stops > li').first()).toContainText('Mysore Palace');
  await page.getByRole('button', { name: 'Stop rehearsal' }).click();
  await expect(page.getByText('This rain is made up', { exact: false })).toHaveCount(0);
});

test('swaps to a real indoor place when times cannot be traded', async ({ page }) => {
  await openSample(page);
  await tab(page, 'Budget');
  // Paid stops are fixed, so nothing is left to trade with.
  for (const name of ['Mysore Palace', 'Railway Museum', 'Jaganmohan Palace gallery']) {
    await page.getByLabel(`Paid for ${name}`).fill('100');
    await page.getByLabel(`Paid for ${name}`).press('Enter');
  }
  await rehearse(page, 14);
  await tab(page, 'Plan');
  await page.getByRole('button', { name: 'Swap Karanji Lake' }).click();
  await expect(page.locator('.stops')).toContainText('Was Karanji Lake');
});

test('edits, adds, moves and removes stops', async ({ page }) => {
  await openSample(page);
  const stops = page.locator('.stops > li');
  await stops.first().locator('.stop-main').click();
  await page.getByLabel('Name').fill('Palace at dusk');
  await page.getByLabel('Starts').fill('19:00');
  await page.getByRole('button', { name: 'Save stop' }).click();
  await expect(stops.last()).toContainText('Palace at dusk');
  await page.getByRole('button', { name: 'Add a stop' }).click();
  await page.getByLabel('Filter places by name').fill('folklore');
  await expect(page.getByText('1 of', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Add Folklore Museum' }).click();
  await expect(stops).toHaveCount(6);
  await stops.filter({ hasText: 'Folklore' }).locator('.stop-main').click();
  await page.getByRole('combobox', { name: 'Day' }).selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Save stop' }).click();
  await expect(stops).toHaveCount(5);
  await stops.first().locator('.stop-main').click();
  await page.getByRole('button', { name: 'Remove stop' }).click();
  await expect(stops).toHaveCount(4);
});

test('budget reacts to what is paid', async ({ page }) => {
  await openSample(page);
  await tab(page, 'Budget');
  await expect(page.getByRole('heading', { name: /On track/ })).toBeVisible();
  await page.getByLabel('Paid for Mysore Palace').fill('9000');
  await page.getByLabel('Paid for Mysore Palace').press('Enter');
  await expect(page.getByRole('heading', { name: /over budget/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Where you could cut' })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Paid for Mysore Palace')).toHaveValue('9000');
});

test('answers from the trip when AI is off', async ({ page }) => {
  await openSample(page);
  await tab(page, 'Ask');
  await expect(page.getByText('The AI assistant is off', { exact: false })).toBeVisible();
  await page.getByRole('textbox', { name: 'Your question' }).fill('what is planned on day 2');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('log')).toContainText('Chamundi Hill');
});

test('AI edits wait for approval', async ({ page }) => {
  await page.route('**/api/health', (r) => r.fulfill({ json: { status: 'ok', ai: true, traffic: false, places: 'openstreetmap' } }));
  await page.route('**/api/assistant', (r) => r.fulfill({ json: { reply: 'मैं इसे हटा सकता हूँ।', edits: [{ op: 'remove', stopId: 's1' }] } }));
  await openSample(page);
  await tab(page, 'Ask');
  await page.getByLabel('Language').selectOption('hi-IN');
  await page.getByRole('textbox', { name: 'Your question' }).fill('remove the palace');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Remove Mysore Palace')).toBeVisible();
  await page.getByRole('button', { name: 'Make changes' }).click();
  await tab(page, 'Plan');
  await expect(page.locator('.stops > li')).toHaveCount(4);
});

test('a shared link opens on another device without spending', async ({ page, browser }) => {
  await openSample(page);
  await tab(page, 'Budget');
  await page.getByLabel('Paid for Mysore Palace').fill('700');
  await page.getByLabel('Paid for Mysore Palace').press('Enter');
  await page.getByRole('button', { name: 'Share' }).click();
  const url = await page.getByLabel('Link', { exact: true }).inputValue();
  const other = await browser.newContext();
  const guest = await other.newPage();
  await guest.goto(url);
  await guest.getByRole('button', { name: 'Save a copy' }).click();
  await expect(guest.locator('.stops > li')).toHaveCount(5);
  await expect(guest.getByText('paid', { exact: true })).toHaveCount(0);
  await guest.goto(url.slice(0, -40));
  await expect(guest.getByRole('heading', { name: 'This link is incomplete' })).toBeVisible();
  await other.close();
});

test('exports a calendar file', async ({ page }) => {
  await openSample(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Add to calendar' }).click();
  expect((await download).suggestedFilename()).toBe('safar-mysuru.ics');
});

test('map shows pins, route, chargers and says when tiles fail', async ({ page }) => {
  await openSample(page);
  await tab(page, 'Map');
  await expect(page.locator('.map-tab .pin')).toHaveCount(5);
  await expect(page.getByText(/of driving/)).toBeVisible();
  await expect(page.getByText('The map background is not loading', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: /EV charging/ }).click();
  await expect(page.locator('.pin-charger')).toHaveCount(1);
  await expect(page.getByText('is not known', { exact: false })).toBeVisible();
});

test('says so when the forecast is down and keeps the plan', async ({ page }) => {
  await page.route('**/api/forecast**', (r) => r.fulfill({ status: 502, json: { error: { code: 'upstream', message: 'Open-Meteo could not be reached. Try again in a moment.' } } }));
  await openSample(page);
  await expect(page.getByText('Rain is not being checked.', { exact: false })).toBeVisible();
  await expect(page.locator('.stops > li')).toHaveCount(5);
});

test('survives damaged saved data', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('safar.trips.v2', '[{"id":"x"},null]'));
  await page.goto('/trips');
  await expect(page.getByText('No trips yet.', { exact: false })).toBeVisible();
});

test('explore filters with live counts and deletes can be undone', async ({ page }) => {
  await openSample(page);
  await page.goto('/explore');
  await page.getByRole('button', { name: /^Indoors/ }).click();
  await expect(page.locator('.place-list')).not.toContainText('Karanji Lake');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator('.place-list')).toContainText('Karanji Lake');
  await page.goto('/trips');
  await page.getByRole('button', { name: 'Delete Mysuru' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('link', { name: /Mysuru/ })).toBeVisible();
});

test('keyboard: command menu and j/k', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Keyboard shortcuts are for desktop');
  await openSample(page);
  await page.locator('.stops').waitFor();
  await page.keyboard.press('j');
  await page.keyboard.press('j');
  await expect(page.locator('.stops > li').nth(1).locator('.stop-main')).toBeFocused();
  await page.keyboard.press('Control+k');
  await page.keyboard.type('budget');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/budget$/);
});

for (const theme of ['light', 'dark'] as const) {
  test(`every screen is accessible and fits, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await openSample(page);
    await rehearse(page, 14);
    await tab(page, 'Plan');
    await expect(page.locator('.rain-panel')).toBeVisible();
    const scan = async (name: string): Promise<void> => {
      // Map pins can overlap when stops are close. The list under the map offers the same choice.
      const { violations } = await new AxeBuilder({ page }).exclude('.leaflet-marker-pane').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
      await noOverflow(page);
    };
    await scan('plan');
    for (const name of ['Map', 'Weather', 'Budget', 'Ask']) {
      await tab(page, name);
      await page.waitForTimeout(300);
      await scan(name);
    }
    for (const path of ['/', '/new', '/trips', '/explore', '/shared', '/nope']) {
      await page.goto(path);
      await page.waitForTimeout(300);
      await scan(path);
    }
  });
}
