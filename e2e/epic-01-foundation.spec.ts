import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { stepPaced } from './helpers/pace';

test.describe('Epic 01 — Foundation', () => {
  test.setTimeout(120_000);

  test('PMO sees workforce dashboard and full PMO navigation', async ({ page }) => {
    await stepPaced(page,'Login as PMO', async () => {
      await login(page, 'pmo.user');
      await expect(page.getByRole('heading', { name: /welcome back, pmo\.user/i })).toBeVisible();
    });

    await stepPaced(page,'Open workforce dashboard with summary cards', async () => {
      await page.getByRole('link', { name: 'Workforce Dashboard' }).click();
      await expect(page).toHaveURL(/\/workforce\/dashboard$/);
      await expect(page.getByRole('heading', { name: 'Workforce Dashboard' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Open Bench' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Search Availability' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Projects' })).toBeVisible();
    });

    await stepPaced(page,'Verify PMO-only workforce links', async () => {
      await expect(page.getByRole('link', { name: 'Workforce Import' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Workflows' })).toBeVisible();
    });
  });

  test('HRBP sees workforce pages but not PMO-only areas', async ({ page }) => {
    await stepPaced(page,'Login as HRBP', async () => {
      await login(page, 'hrbp.user');
      await expect(page.getByRole('heading', { name: /welcome back, hrbp\.user/i })).toBeVisible();
    });

    await stepPaced(page,'RBAC: no dashboard or import links', async () => {
      await expect(page.getByRole('link', { name: 'Workforce Dashboard' })).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Workforce Import' })).toHaveCount(0);
    });

    await stepPaced(page,'Navigate workforce pages available to HRBP', async () => {
      for (const [link, heading] of [
        ['Projects', 'Projects'],
        ['Bench', 'Bench'],
        ['Availability', 'Availability'],
        ['Workflows', 'Workflows']
      ] as const) {
        await page.getByRole('link', { name: link }).click();
        await expect(page.getByRole('heading', { name: heading })).toBeVisible();
      }
    });
  });
});
