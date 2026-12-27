import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Map backgrounds come from the internet; the tests do not depend on them.
  await page.route(/openfreemap|arcgisonline|api\.tomtom\.com/, (r) => r.abort());
  // The browser asks Wikimedia itself, so those questions go to the same stand-in the server uses.
  await page.route(/(commons\.wikimedia|www\.wikidata|en\.wikipedia|en\.wikivoyage)\.org\/w\/api/, async (r) => {
    const url = new URL(r.request().url());
    const answer = await page.request.get(`http://127.0.0.1:4999/${url.host}${url.pathname}${url.search}`).then((a) => a.json() as Promise<unknown>).catch(() => null);
    await (answer ? r.fulfill({ json: answer, headers: { 'Access-Control-Allow-Origin': '*' } }) : r.abort()).catch(() => undefined);
  });
  await page.route(/thumb\.wikimedia/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="64"><path fill="#6fa8a3" d="M0 0h96v64H0z"/></svg>' }));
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

test('dragging the rain changes which stop gets wet, by keyboard and pointer', async ({ page }) => {
  await page.goto('/');
  const hero = page.getByRole('region', { name: /move the rain/i });
  await expect(hero.getByText('Karanji Lake would get wet.')).toBeVisible();
  await hero.getByRole('button', { name: 'Fix this day' }).click();
  await expect(hero.getByText(/Karanji Lake moves to/)).toBeVisible();
  const rain = hero.getByRole('slider', { name: 'Move the rain' });
  await rain.press('Home');
  await expect(rain).toHaveAttribute('aria-valuetext', 'Rain from 08:00 to 11:00');
  await expect(hero.getByText('Every outdoor stop stays dry.')).toBeVisible();
  // The shower glides to its new hour. Hovering waits until it has arrived, as a hand would.
  await rain.hover();
  const from = await rain.boundingBox();
  if (!from) throw new Error('No rain to drag');
  const y = from.y + from.height / 2;
  await page.mouse.move(from.x + from.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width * 2.5, y, { steps: 8 });
  await page.mouse.up();
  await expect(rain).toHaveAttribute('aria-valuetext', 'Rain from 14:00 to 17:00');
  await expect(hero.getByText('Karanji Lake would get wet.')).toBeVisible();
});

test('photos carry their credit, and a place without one is shown from above and says so', async ({ page }) => {
  await page.route(/arcgisonline/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="72" height="48"><path fill="#5b6b4a" d="M0 0h72v48H0z"/></svg>' }));
  await openSample(page);
  await page.locator('.stops > li').first().locator('.stop-main').click();
  const dialog = page.getByRole('dialog', { name: 'Edit stop' });
  await expect(dialog.getByRole('img', { name: /^Mysore Palace, photo by/ })).toBeVisible();
  await expect(dialog.getByRole('link', { name: /CC BY-SA 4.0/ })).toHaveAttribute('href', /commons\.wikimedia\.org/);
  await page.keyboard.press('Escape');
  // Lunch is not a landmark, and nobody has published a photo of the Folklore Museum.
  await expect(page.locator('.stops > li').nth(2).getByRole('img', { name: 'Lunch near Devaraja Market, seen from above' })).toBeVisible();
  await page.goto('/explore');
  await page.getByRole('textbox', { name: 'Filter places by name' }).or(page.getByLabel('Filter places by name')).first().fill('folklore');
  await expect(page.getByRole('img', { name: 'Folklore Museum, seen from above' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Seen from above, Esri' })).toBeVisible();
});

test('starts a plan from the landing page, by town or by photo', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Where are you going?' }).fill('mysu');
  await page.getByRole('option', { name: /Mysuru/ }).click();
  await page.getByRole('combobox', { name: 'Days' }).selectOption('5');
  await page.getByRole('button', { name: 'Plan Mysuru' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'When?' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Days' }).getByRole('status')).toHaveText('5');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('combobox', { name: 'Destination' })).toHaveValue('Mysuru');
  await page.goto('/');
  await expect(page.locator('.towns')).toContainText('rain 14:00 to 18:00');
  await page.getByRole('button', { name: 'Hampi', exact: true }).click();
  await expect(page.getByRole('img', { name: /^Hampi, photo by/ })).toBeVisible();
  await page.getByRole('button', { name: 'Make it rain' }).click();
  await expect(page.locator('.hero-now')).toContainText('Pretend rain');
  await expect(page.locator('.hero-now .glyph.rain')).toBeVisible();
  // The rain has to be moving, and on screen at the same time as the button that starts it.
  await expect(page.locator('.hero .rain-overlay')).toBeInViewport({ ratio: 0.5 });
  const moved = await page.locator('.hero .rain-overlay').evaluate(async (el) => {
    const canvas = el as HTMLCanvasElement;
    const read = (): Uint8ClampedArray => canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data ?? new Uint8ClampedArray();
    await new Promise((r) => setTimeout(r, 900));
    const one = read();
    await new Promise((r) => setTimeout(r, 250));
    const two = read();
    let changed = 0;
    for (let i = 0; i < one.length; i += 4) if (Math.abs((one[i] ?? 0) - (two[i] ?? 0)) > 40) changed += 1;
    return changed / (one.length / 4);
  });
  expect(moved).toBeGreaterThan(0.01);
  await page.getByRole('button', { name: 'Plan Hampi' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'When?' })).toBeVisible();
});

test('the day plays along the route and can be scrubbed', async ({ page }) => {
  await page.route(/openfreemap/, (r) => r.fulfill({ json: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#dde5e0' } }] } }));
  await openSample(page);
  await tab(page, 'Map');
  await expect(page.locator('.map-stage .pin')).toHaveCount(5);
  await expect(page.getByText('The map background is not loading', { exact: false })).toHaveCount(0);
  await page.getByRole('button', { name: 'Play the day' }).click();
  await expect(page.locator('.traveller')).toBeVisible();
  await expect(page.locator('.play-text')).toContainText('Driving to', { timeout: 15_000 });
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('slider', { name: 'Time of day' }).fill('930');
  await expect(page.locator('.play-text')).toContainText('At Karanji Lake');
  await page.getByRole('button', { name: 'Stop 4: Karanji Lake', exact: false }).click();
  await expect(page.getByRole('complementary', { name: 'Karanji Lake' })).toContainText('15:00');
});

test('weather can be stepped through by the hour', async ({ page }) => {
  await openSample(page);
  await tab(page, 'Weather');
  const hour = page.getByRole('slider', { name: 'Hour' });
  await hour.fill('15');
  await expect(page.locator('.hour-now')).toContainText('82% chance of rain');
  await expect(page.locator('.hour-now')).toContainText('At Karanji Lake');
  await hour.fill('9');
  await expect(page.locator('.hour-now')).toContainText('6% chance of rain');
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
  for (const name of ['Mysore Palace', 'Rail Museum', 'Jaganmohan Palace']) {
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

test('dialogs keep their own width inside the trip page', async ({ page }) => {
  await openSample(page);
  await page.getByRole('button', { name: 'Share' }).click();
  const box = await page.getByRole('dialog', { name: 'Share this trip' }).boundingBox();
  expect(box?.width ?? 9999).toBeLessThanOrEqual(520);
});

test('two quick edits are both kept', async ({ page }) => {
  await openSample(page);
  await tab(page, 'Budget');
  await expect(page.getByLabel('Paid for Rail Museum')).toBeVisible();
  // Both fields are left in the same instant, faster than the page animates.
  await page.evaluate(() => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    for (const name of ['Mysore Palace', 'Rail Museum']) {
      const input = document.querySelector<HTMLInputElement>(`input[aria-label="Paid for ${name}"]`);
      input?.focus();
      set?.call(input, '100');
      input?.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await expect(page.locator('.budget .lede')).toContainText('₹200 paid so far');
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

test('builds a new trip from one sentence in the chat', async ({ page }) => {
  await openSample(page);
  await tab(page, 'Ask');
  const log = page.getByRole('log');
  await expect(log.getByRole('region', { name: 'Day 2' })).toContainText('Mysore Zoo');
  await page.getByRole('textbox', { name: 'Your question' }).fill('Plan 2 days in Mysuru from tomorrow for 4 people under 20k');
  await page.keyboard.press('Enter');
  await expect(page).not.toHaveURL(/trip\/sample/);
  await expect(page.getByText('under \u20b912,000')).toHaveCount(0);
  await expect(log.getByRole('article', { name: 'You' })).toContainText('for 4 people under 20k');
  await expect(log.getByRole('article', { name: 'SAFAR' })).toContainText('for 4 within \u20b920,000');
  await expect(log.getByRole('region', { name: 'Day 1' }).getByRole('listitem')).toHaveCount(5);
  await page.reload();
  await expect(log.getByRole('article', { name: 'SAFAR' })).toContainText('Here is a plan for 2 days');
  await page.goto('/new');
  await page.getByLabel('Or say it in one sentence').fill('one day in Nowhereville');
  await page.getByRole('button', { name: 'Plan it' }).click();
  await expect(page.getByText('No town called Nowhereville was found.', { exact: false })).toBeVisible();
});

test('pages glide from one to the next', async ({ page }) => {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = ((f: () => void) => { const t = start(f); void t.finished.then(() => seen.push('done')); return t; }) as typeof document.startViewTransition;
  });
  await page.goto('/');
  for (const name of ['Explore', 'Trips']) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(900);
  }
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen.length)).toBe(2);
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
  await expect(page.locator('.map-stage .pin')).toHaveCount(5);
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
  await expect(page.locator('.place-cards')).not.toContainText('Karanji Lake');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator('.place-cards')).toContainText('Karanji Lake');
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
    test.slow();
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await openSample(page);
    await rehearse(page, 14);
    await tab(page, 'Plan');
    await expect(page.locator('.rain-panel')).toBeVisible();
    const scan = async (name: string): Promise<void> => {
      // Map pins can overlap when stops are close. The list under the map offers the same choice.
      const { violations } = await new AxeBuilder({ page }).exclude('.map .pin').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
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
