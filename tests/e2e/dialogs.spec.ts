import { expect, test } from '@playwright/test';

const key = 'abisal-kesif-progress-v1';

test.beforeEach(async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.addInitScript(storageKey => {
    localStorage.setItem(storageKey, JSON.stringify({
      visitedZones: ['hadal'], discoveredIds: ['titanic'], maxDepthReached: 7000,
    }));
  }, key);
});

test('catalog traps focus, locks scrolling and opens the photo fallback', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
      if (kind === 'webgl2') return null;
      return Reflect.apply(original, this, [kind, ...args]);
    } as typeof original;
  });
  const logs: string[] = [];
  page.on('console', msg => logs.push(msg.text()));
  await page.goto('/');
  await page.getByText('KATALOGDA DEVAM ET').click();
  expect(logs.some(line => line.includes('[OceanEngine]'))).toBeTruthy();
  const catalog = page.getByRole('dialog', { name: /Deniz canlıları/ });
  const close = catalog.getByRole('button', { name: 'Kapat' });
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(catalog.locator('button').last()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden');
  await catalog.getByText('İNCELE', { exact: true }).first().click();
  await expect(page.getByRole('dialog').getByText('3B MODEL').locator('..')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden');
  await page.getByRole('button', { name: 'DALIŞA BAŞLA', exact: true }).click();
  await expect(page.getByTitle('Dalış Keşif Raporunu Aç')).toContainText('2/5');
});

test('reset requires explicit confirmation and returns focus', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByTitle('Dalış Keşif Raporunu Aç');
  await trigger.click();
  const reset = page.getByRole('button', { name: 'KEŞFİ SIFIRLA' });
  await reset.click();
  await expect(page.getByText('Vazgeç')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(reset).toBeFocused();
  const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)!), key);
  expect((await read()).maxDepthReached).toBe(7000);
  await reset.click();
  await page.getByText('Kaydı sil', { exact: true }).click();
  await expect.poll(read).toEqual({ visitedZones: [], discoveredIds: [], maxDepthReached: 0 });
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});
