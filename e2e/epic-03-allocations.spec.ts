import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { uniqueRunId } from './helpers/run-id';
import {
  confirmAllocationDialog,
  createAdditionalProject,
  createAllocationOnCurrentProject,
  createClientAndProject
} from './helpers/workforce';
import { stepPaced } from './helpers/pace';

test.describe('Epic 03 — Allocations', () => {
  test.setTimeout(180_000);

  test('PMO allocates Employee One, detects conflict, and overrides second allocation', async ({ page }) => {
    const runId = uniqueRunId();
    const clientName = `Alloc Client ${runId}`;
    const projectOneName = `Project Alpha ${runId}`;
    const projectOneCode = `ALPHA-${runId}`;
    const projectTwoName = `Project Beta ${runId}`;
    const projectTwoCode = `BETA-${runId}`;

    await stepPaced(page,'Login as PMO', async () => {
      await login(page, 'pmo.user');
    });

    await stepPaced(page,'Create first project', async () => {
      await createClientAndProject(page, clientName, projectOneName, projectOneCode);
    });

    await stepPaced(page,'Allocate Employee One at 80%', async () => {
      await createAllocationOnCurrentProject(page, { pct: 80, role: 'Developer' });
    });

    await stepPaced(page,'Create second project', async () => {
      await createAdditionalProject(page, clientName, projectTwoName, projectTwoCode);
    });

    await stepPaced(page,'Second allocation triggers conflict and PMO override', async () => {
      await page.getByRole('button', { name: 'Add Allocation' }).click();
      const allocationDialog = page.getByRole('dialog', { name: 'Create Allocation' });
      await expect(allocationDialog).toBeVisible();

      const employeeField = allocationDialog.getByRole('combobox', { name: 'Employee' });
      await employeeField.click();
      await employeeField.fill('Employee');
      await page.getByRole('option', { name: 'Employee One (EMP003)' }).click();
      await allocationDialog.getByRole('textbox', { name: 'Role on project' }).fill('Consultant');
      await allocationDialog.getByRole('spinbutton', { name: 'Allocation %' }).fill('30');
      await confirmAllocationDialog(allocationDialog, {
        overrideReason: 'E2E epic 03 — mandatory override for 110% overallocation'
      });
      await expect(page.getByRole('cell', { name: 'Employee One' })).toBeVisible();
    });

    await stepPaced(page,'Allocation history is readable', async () => {
      await page.getByRole('button', { name: 'History' }).first().click();
      const historyDialog = page.getByRole('dialog', { name: 'Allocation History' });
      await expect(historyDialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(historyDialog).toBeHidden();
    });
  });
});
