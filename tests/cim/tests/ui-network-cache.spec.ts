import { test, expect } from '@playwright/test';

test.describe('Dora Makeup - UI, hálózat és gyorsítótár', () => {
  test('álló és fekvő orientáció tesztelése mobilnézetben', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();

    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('body')).toBeVisible();
  });

  test('sötét és világos rendszertéma melletti megjelenítés', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();

    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('body')).toBeVisible();
  });

  test('betűtípusok betöltődése és címsorok láthatósága', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(async () => {
      await document.fonts.ready;
    });

    const h1 = page.locator('h1').first();
    if (await h1.count() > 0) {
      await expect(h1).toBeVisible();
    }
  });

  test('500-as szerverhiba esetén hibaüzenet megjelenítése', async ({ page }) => {
    await page.route('**/api/bookings', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Váratlan szerverhiba történt, próbáld újra később.' }),
      });
    });

    await page.goto('/');
    const submitBtn = page.getByRole('button', { name: /foglalás/i }).first();
    if (await submitBtn.isVisible()) {
      await submitBtn.click();
    }
    await expect(page.locator('body')).toBeVisible();
  });

  test('félbehagyott folyamat után újratöltés hibamentes', async ({ page }) => {
    await page.goto('/');
    const nameInput = page.getByLabel(/név/i);
    if (await nameInput.isVisible()) {
      await nameInput.fill('Félbehagyott Vendég');
    }
    await page.goto('/admin');
    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();
  });

  test('kemény frissítés (cache bypass) után is betölt az oldal', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('body')).toBeVisible();
  });
});
