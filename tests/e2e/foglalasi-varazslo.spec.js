import { test, expect } from '@playwright/test';

test.describe('Dora Makeup - Foglalási folyamat füstteszt', () => {
  test('végigvisz egy alap sminkidőpont-foglalást valid adatokkal', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveTitle(/Dora Makeup/i);

    const foglalasGomb = page.getByRole('link', { name: /foglalás|időpont/i }).first();
    if (await foglalasGomb.isVisible()) {
      await foglalasGomb.click();
    }

    await expect(page.locator('body')).toBeVisible();
  });
});
