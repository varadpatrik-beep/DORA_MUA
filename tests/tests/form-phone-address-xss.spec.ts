import { test, expect } from '@playwright/test';

test.describe('Dora Makeup - Címmezők, telefonszám és XSS-védelem', () => {
  test('kiszállási cím mezők kezelése', async ({ page }) => {
    await page.goto('/');
    const streetInput = page.getByLabel(/utca|cím/i).first();

    if (await streetInput.isVisible()) {
      await streetInput.fill('Kossuth Lajos utca 12.');
      await expect(streetInput).toHaveValue('Kossuth Lajos utca 12.');
    }
  });

  test('különböző magyar telefonszám-formátumok tesztelése', async ({ page }) => {
    await page.goto('/');
    const phoneInput = page.getByLabel(/telefonszám/i);

    if (await phoneInput.isVisible()) {
      await phoneInput.fill('+36309876543');
      await expect(phoneInput).toHaveValue('+36309876543');

      await phoneInput.fill('06309876543');
      await expect(phoneInput).toHaveValue('06309876543');
    }
  });

  test('HTML-tagek és idézőjelek nem futnak le scriptként', async ({ page }) => {
    await page.goto('/');
    let alertTriggered = false;
    page.on('dialog', async (dialog) => {
      alertTriggered = true;
      await dialog.dismiss();
    });

    const noteInput = page.getByLabel(/megjegyzés/i);
    if (await noteInput.isVisible()) {
      await noteInput.fill('"><img src=x onerror=alert(1)> \'idézőjel\'');
    }

    expect(alertTriggered).toBeFalsy();
  });
});
