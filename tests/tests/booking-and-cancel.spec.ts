import { test, expect } from '@playwright/test';

test.describe('Dora Makeup - Foglalás és lemondás', () => {
  test('időpont-kalkulátor és magyar irányítószám automatikus kitöltése', async ({ page }) => {
    await page.goto('/');

    await page.getByLabel(/szolgáltatás/i).selectOption({ index: 1 });
    await page.getByLabel(/irányítószám/i).fill('3300');

    const cityInput = page.getByLabel(/település/i);
    await expect(cityInput).toHaveValue(/eger/i);
  });

  test('dupla foglalás megakadályozása párhuzamos kérésnél', async ({ request }) => {
    const payload = {
      serviceId: 'makeup-classic',
      date: '2026-12-10',
      time: '10:00',
      name: 'Teszt Elek',
      email: 'teszt@example.com',
    };

    const [res1, res2] = await Promise.all([
      request.post('/api/bookings', { data: payload }),
      request.post('/api/bookings', { data: payload }),
    ]);

    const statuses = [res1.status(), res2.status()].sort();
    expect(statuses).toContain(201);
    expect([400, 409]).toContain(statuses[1]);
  });

  test('lemondó link használata és ismételt kattintás elutasítása', async ({ page }) => {
    await page.goto('/cancel?token=teszt-token-123');
    await page.getByRole('button', { name: /lemondás megerősítése/i }).click();
    await expect(page.getByText(/sikeresen lemondva/i)).toBeVisible();

    await page.reload();
    await expect(page.getByText(/érvénytelen vagy már felhasznált/i)).toBeVisible();
  });
});
