import { expect, test } from '@playwright/test';

test('depth choices show different telemetry and an invalid choice can recover', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./');
  const menu = page.getByRole('button', { name: 'MENÜ', exact: true });
  const input = page.getByRole('textbox', { name: 'Hedef derinlik (metre)' });
  const submit = page.getByRole('button', { name: 'DERİNLİĞE GİT' });

  await menu.click();
  await input.fill('140');
  await submit.click();
  await expect(page.getByText('-140 m', { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('15 ATM', { exact: true })).toBeVisible();

  await menu.click();
  await input.fill('3.800');
  await submit.click();
  await expect(page.getByText('-3.800 m', { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('381 ATM', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'TİTANİC BELGESELİNİ İNCELE' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: /RMS Titanic/i })).toBeVisible();
  await page.getByRole('button', { name: 'Kapat' }).click();

  await menu.click();
  await input.fill('abc');
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('Geçersiz değer');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await input.fill('15000');
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('Challenger Deep');
  await page.getByRole('button', { name: '10.935 m’ye Dal' }).click();
  await expect(page.getByText('-10.935 m', { exact: true })).toBeVisible({ timeout: 20_000 });
});

test.describe('mobile expedition', () => {
  test.use({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, actionTimeout: 15_000 });

  test('completes the mission and keeps the report after reloading', async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto('./');
    await page.getByRole('button', { name: 'DALIŞA BAŞLA', exact: true }).tap();
    const reportButton = page.getByTitle('Dalış Keşif Raporunu Aç');
    await expect(reportButton).toContainText('1/5', { timeout: 20_000 });
    const report = page.getByRole('dialog', { name: 'Dalış keşif raporu' });
    const zones = [/Alacakaranlık Kuşağı/i, /Gece Yarısı Kuşağı/i, /Abisal Kuşak/i, /Hadal Kuşak/i];
    for (const [index, zone] of zones.entries()) {
      await reportButton.tap();
      await report.getByRole('button', { name: zone }).tap();
      await expect(reportButton).toContainText(`${index + 2}/5`, { timeout: 20_000 });
    }

    const catalog = page.getByRole('dialog', { name: /Deniz canlıları/ });
    const search = catalog.getByRole('textbox');
    for (const [index, animal] of ['kaplumbağa', 'orkinos', 'köpekbalığı'].entries()) {
      await page.getByRole('button', { name: 'CANLILAR', exact: true }).tap();
      if (index === 0) {
        await search.fill('aslan');
        await catalog.getByRole('button', { name: 'ARAMAYI VE FİLTREYİ TEMİZLE' }).tap();
        await expect(search).toHaveValue('');
      }
      await search.fill(animal);
      await catalog.getByRole('button', { name: 'İNCELE', exact: true }).first().tap();
      const detail = page.getByRole('dialog');
      await detail.getByRole('button', { name: 'BELGESEL FOTOĞRAFI' }).tap();
      await expect(detail.locator('img').first()).toBeVisible();
      await detail.getByRole('button', { name: 'Kapat' }).tap();
    }

    await reportButton.tap();
    await expect(report.getByText('GÖREV TAMAMLANDI', { exact: true })).toBeVisible();
    await page.reload();
    await reportButton.tap();
    await expect(report.getByText('GÖREV TAMAMLANDI', { exact: true })).toBeVisible();
  });
});
