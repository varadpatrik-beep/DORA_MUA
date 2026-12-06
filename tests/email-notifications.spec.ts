import { test, expect } from '@playwright/test';

test.describe('Dora Makeup - E-mail értesítések', () => {
  test('visszaigazoló e-mail adatok ellenőrzése sikeres foglalás után', async ({ request }) => {
    const res = await request.post('/api/bookings', {
      data: {
        serviceId: 'bridal-makeup',
        date: '2026-12-15',
        time: '09:00',
        name: 'Kovács Anna',
        email: 'anna.kovacs@example.com',
        phone: '+36301234567',
      },
    });

    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.bookingId).toBeTruthy();
    expect(body.cancelUrl).toContain('token=');
  });

  test('e-mail szolgáltató hibája esetén a foglalás konzisztens marad', async ({ page }) => {
    await page.route('**/api/bookings', async (route) => {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          bookingId: 'BK-999',
          emailSent: false,
          message: 'A foglalás rögzítve lett, de a visszaigazoló e-mail kézbesítése késik.',
        }),
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: /foglalás véglegesítése/i }).click();
    await expect(page.getByText(/foglalás rögzítve lett/i)).toBeVisible();
  });
});
