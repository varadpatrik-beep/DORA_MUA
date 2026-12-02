import { test, expect } from '@playwright/test';

test.describe('Dora Makeup - Admin, GDPR és UI tesztek', () => {
  test('védett /admin felület elérése bejelentkezés nélkül blokkolva van', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/login|admin/i);
    await expect(page.getByRole('button', { name: /belépés/i })).toBeVisible();
  });

  test('XSS-próba és hosszú szöveg kezelése a megjegyzésmezőben', async ({ page }) => {
    await page.goto('/');
    const longNote = `<script>alert("xss")</script> ${'Nagyon hosszú megjegyzés '.repeat(25)}`;

    await page.getByLabel(/megjegyzés/i).fill(longNote);
    await expect(page.getByLabel(/megjegyzés/i)).toHaveValue(longNote);
  });

  test('mobilnézetben nincs vízszintes túlcsordulás', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasHorizontalOverflow).toBeFalsy();
  });
});
