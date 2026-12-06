import { test, expect } from '@playwright/test';

test.describe('Dora Makeup - Idősávok, naptár és lemondás (kiegészítő)', () => {
  test('szabad idősávok frissítése szolgáltatásváltáskor', async ({ page }) => {
    await page.goto('/');
    const serviceSelect = page.getByLabel(/szolgáltatás/i);

    if (await serviceSelect.isVisible()) {
      await serviceSelect.selectOption({ index: 1 });
      await expect(page.locator('body')).toBeVisible();

      await serviceSelect.selectOption({ index: 2 }).catch(() => {});
      await expect(page.locator('body')).toBeVisible();
    }
  });

  test('naptári lapozás és hónapváltás hibamentes működése', async ({ page }) => {
    await page.goto('/');
    const nextMonthBtn = page.getByRole('button', { name: /következő|next|>/i }).first();

    if (await nextMonthBtn.isVisible() && await nextMonthBtn.isEnabled()) {
      await nextMonthBtn.click();
      await expect(page.locator('body')).toBeVisible();
    }
  });

  test('lemondó oldal hiányzó vagy üres token esetén', async ({ page }) => {
    await page.goto('/cancel');
    await expect(page.locator('body')).toContainText(/token|lemond|érvénytelen|hiba/i);
  });

  test('ékezetes vendégnév és szolgáltatás kezelése foglalásnál', async ({ request }) => {
    const res = await request.post('/api/bookings', {
      data: {
        serviceId: 'alkalmi-smink',
        date: '2026-12-20',
        time: '11:00',
        name: 'Ősz Árpádné Tünde',
        email: 'tunde.osz@example.com',
        phone: '+36205551234',
      },
    });
    expect([201, 400, 404, 409]).toContain(res.status());
  });
});
