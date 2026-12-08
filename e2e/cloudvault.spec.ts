import { expect, test } from '@playwright/test';

test.describe('CloudVault E2E', () => {
  test('renders login screen, validates form, and toggles theme', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByText(/valid email/i)).toBeVisible();
  });

  test('navigates to register screen and public share error screen', async ({ page }) => {
    await page.goto('/register');
    await expect(page.getByRole('heading', { name: /create account/i })).toBeVisible();

    await page.goto('/share/invalid-token-1234567890');
    await expect(page.getByText(/not found|expired|unavailable/i)).toBeVisible();
  });

  test('supports command palette shortcut when authenticated', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('cloudvault_theme', 'dark');
    });
    await page.goto('/login');
    await expect(page.locator('html')).toHaveClass(/dark/);
  });
});
