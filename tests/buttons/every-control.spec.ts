import { expect, test, type Page } from '@playwright/test';

/**
 * Presses every visible control on every screen, one at a time from a fresh page, then every control in any
 * dialog that opens. Nothing may throw, blank the page, or lead to a missing page. Run with `npm run test:buttons`.
 */
const SCREENS = ['/', '/new', '/trips', '/explore', '/trip/ID/plan', '/trip/ID/map', '/trip/ID/weather', '/trip/ID/budget', '/trip/ID/ask', '/nowhere'];
const CONTROLS = 'button:not([disabled]), a[href], summary, select, input:not([type=hidden]):not([disabled]), textarea';
const DIALOG = 'dialog[open], [role=dialog]';

const isolate = async (page: Page): Promise<void> => {
  await page.route(/openfreemap|arcgisonline|api\.tomtom\.com/, (r) => r.abort());
  await page.route(/thumb\.wikimedia/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="64"><path fill="#6fa8a3" d="M0 0h96v64H0z"/></svg>' }));
  await page.route(/(commons\.wikimedia|www\.wikidata|en\.wikipedia|en\.wikivoyage)\.org\/w\/api/, (r) => r.fulfill({ json: {}, headers: { 'Access-Control-Allow-Origin': '*' } }).catch(() => undefined));
  await page.context().route(/^https?:\/\/(?!localhost|127\.)/, (r) => r.request().isNavigationRequest() ? r.fulfill({ contentType: 'text/html', body: 'outside' }) : r.fallback());
  await page.addInitScript(() => { window.print = () => undefined; });
};

for (const screen of SCREENS) {
  test(`every control on ${screen}`, async ({ page }) => {
    test.setTimeout(900_000);
    const faults: string[] = [];
    let doing = '';
    page.on('pageerror', (e) => faults.push(`${doing}: threw ${e.message}`));
    page.on('dialog', (d) => { faults.push(`${doing}: opened a browser alert`); void d.dismiss(); });
    await isolate(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Open the sample trip' }).click();
    await page.waitForURL(/\/trip\//);
    const id = /\/trip\/([^/]+)/.exec(page.url())?.[1] ?? '';
    const path = screen.replace('ID', id);
    const saved = await page.evaluate(() => JSON.stringify(localStorage));
    const open = async (): Promise<void> => {
      await page.evaluate((s) => { localStorage.clear(); for (const [k, v] of Object.entries(JSON.parse(s) as Record<string, string>)) localStorage.setItem(k, v); }, saved);
      await page.goto(path);
      await page.locator('h1').first().waitFor();
      await page.waitForTimeout(250);
    };
    const seen = (fault: string): void => { faults.push(`${doing}: ${fault}`); console.log(`FAULT ${doing}: ${fault}`); };
    const press = async (scope: string, index: number): Promise<string | null> => {
      const control = page.locator(scope).locator(CONTROLS).filter({ visible: true }).nth(index);
      if (!await control.count()) return null;
      const about = await control.evaluate((el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 50) || el.id}"`);
      doing = `${path} ${about}`;
      const kind = await control.evaluate((el) => el instanceof HTMLSelectElement ? 'select' : el instanceof HTMLTextAreaElement ? 'text' : el instanceof HTMLInputElement ? el.type : 'press');
      try {
        if (about.includes('Skip to content')) await control.press('Enter', { timeout: 3000 });
        else if (kind === 'select') await control.selectOption({ index: (await control.locator('option').count()) - 1 }, { timeout: 3000 });
        else if (kind === 'range') await control.press('ArrowRight', { timeout: 3000 });
        else if (['text', 'search', 'number', 'date', 'time', 'tel'].includes(kind)) await control.click({ timeout: 3000 });
        else await control.click({ timeout: 3000, force: ['checkbox', 'radio'].includes(kind) });
      } catch (error) {
        seen(`could not be pressed (${String(error).split('\n').find((l) => l.includes('intercepts')) ?? String(error).split('\n')[0] ?? ''})`);
      }
      await page.waitForTimeout(200);
      const text = await page.locator('body').innerText({ timeout: 5000 }).catch(() => '');
      if (/This page stopped working/.test(text)) seen('broke the page');
      if (screen !== '/nowhere' && /There is no page here/.test(text)) seen('leads to a missing page');
      if (page.url().startsWith('http://localhost') && text.trim().length < 30) seen('left an empty page');
      return about;
    };
    let pressed = 0;
    const dialogs = new Set<string>();
    for (let i = 0; i < 250; i += 1) {
      await open();
      // The header is the same everywhere, so it is pressed once, from the home page.
      const about = await press(screen === '/' ? 'body' : '#main', i);
      if (about === null) break;
      pressed += 1;
      const dialog = page.locator(DIALOG).filter({ visible: true }).first();
      const name = await dialog.count() ? await dialog.evaluate((el) => `${el.getAttribute('aria-label') ?? ''}${el.querySelector('h1,h2,h3')?.textContent ?? ''}`) : '';
      if (!name || dialogs.has(name)) continue;
      dialogs.add(name);
      for (let j = 0; j < 40; j += 1) {
        if (j > 0) { await open(); await press(screen === '/' ? 'body' : '#main', i); }
        if (await press(DIALOG, j) === null) break;
        pressed += 1;
      }
    }
    console.log(`${path}: ${pressed} pressed, dialogs: ${[...dialogs].join(' | ') || 'none'}`);
    expect(faults).toEqual([]);
  });
}
