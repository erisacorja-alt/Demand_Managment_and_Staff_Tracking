import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { uniqueRunId } from './helpers/run-id';
import { createAllocationOnCurrentProject, createClientAndProject } from './helpers/workforce';
import { stepPaced } from './helpers/pace';

test.describe('Epic 04 — Bench & Availability', () => {
  test.setTimeout(180_000);

  test('PMO reviews bench horizons and searches availability after allocation', async ({ page }) => {
    const runId = uniqueRunId();

    await stepPaced(page,'Login as PMO and create allocation', async () => {
      await login(page, 'pmo.user');
      await createClientAndProject(
        page,
        `Bench Client ${runId}`,
        `Bench Project ${runId}`,
        `BENCH-${runId}`
      );
      await createAllocationOnCurrentProject(page, { pct: 80 });
    });

    await stepPaced(page,'Bench tabs load', async () => {
      await page.getByRole('link', { name: 'Bench' }).click();
      await expect(page.getByRole('heading', { name: 'Bench' })).toBeVisible();

      await page.getByRole('tab', { name: 'Currently on bench' }).click();
      await expect(page.getByRole('table')).toBeVisible();

      await page.getByRole('tab', { name: 'Bench within 15 days' }).click();
      await expect(page.getByRole('table')).toBeVisible();

      await page.getByRole('tab', { name: 'Bench within 30 days' }).click();
      await expect(page.getByRole('table')).toBeVisible();
    });

    await stepPaced(page,'Assigned employee is not on current bench list', async () => {
      await page.getByRole('tab', { name: 'Currently on bench' }).click();
      await expect(page.getByRole('cell', { name: 'Employee One' })).toHaveCount(0);
    });

    await stepPaced(page,'Availability search with filters', async () => {
      await page.getByRole('link', { name: 'Availability' }).click();
      await expect(page.getByRole('heading', { name: 'Availability' })).toBeVisible();
      await expect(page.getByLabel('As-of date')).toBeVisible();
      await expect(page.getByText('Bench (0% allocated)')).toBeVisible();
      await expect(page.getByText('Partial availability', { exact: true })).toBeVisible();
      await expect(page.getByText('Fully available', { exact: true })).toBeVisible();

      const slider = page.getByRole('slider');
      await slider.focus();
      await page.keyboard.press('Home');

      await expect(page.locator('table tbody')).toBeVisible();
    });
  });
});
