import { test, expect } from '@playwright/test';
import { login, relogin } from './helpers/auth';
import { uniqueRunId } from './helpers/run-id';
import {
  createAllocationOnCurrentProject,
  createClientAndProject,
  EMPLOYEE_TWO_ID
} from './helpers/workforce';
import { stepPaced } from './helpers/pace';

test.describe('Epic 08 — Governance', () => {
  test.setTimeout(240_000);

  test('LM submits end-date change and HRBP acknowledges (auto-approved)', async ({ page }) => {
    const runId = uniqueRunId();
    const projectName = `Gov Project ${runId}`;
    const projectCode = `GOV-${runId}`;
    let projectUrl = '';
    const effectiveEndDate = new Date();
    effectiveEndDate.setMonth(effectiveEndDate.getMonth() + 3);
    const endDateValue = effectiveEndDate.toISOString().slice(0, 10);

    await stepPaced(page,'PMO creates project and allocates Employee Two at 30%', async () => {
      await login(page, 'pmo.user');
      await createClientAndProject(page, `Gov Client ${runId}`, projectName, projectCode);
      await createAllocationOnCurrentProject(page, {
        pct: 30,
        role: 'Developer',
        employeeOption: 'Employee Two (EMP004)',
        employeeCellName: 'Employee Two'
      });
      projectUrl = page.url();
    });

    await stepPaced(page,'Line Manager submits end-date change workflow', async () => {
      await relogin(page, 'manager');
      await page.goto(`/employees/${EMPLOYEE_TWO_ID}`);
      await expect(page.getByRole('heading', { name: 'Project Allocations' })).toBeVisible();
      await expect(page.getByRole('cell', { name: projectName })).toBeVisible({ timeout: 30_000 });

      const allocationRow = page.getByRole('row', { name: new RegExp(projectName) });
      await allocationRow.getByRole('button', { name: 'Request change' }).click();

      const submitDialog = page.getByRole('dialog', { name: 'Submit Workflow' });
      await expect(submitDialog).toBeVisible();
      await submitDialog.getByLabel('Request type').click();
      await page.getByRole('option', { name: 'End date change' }).click();
      await submitDialog.getByLabel('Effective end date').fill(endDateValue);
      await submitDialog.getByLabel('Comment').fill(`E2E epic 08 ${runId} — end date change`);
      await submitDialog.getByRole('button', { name: 'Submit' }).click();
      await expect(submitDialog).toBeHidden();
    });

    await stepPaced(page,'HRBP acknowledges workflow (final approval for end-date changes)', async () => {
      await relogin(page, 'hrbp.user');
      await page.getByRole('link', { name: 'Workflows' }).click();
      await expect(page.getByRole('heading', { name: 'Workflows' })).toBeVisible();

      const workflowRow = page.getByRole('row', { name: /End date change/i }).last();
      await expect(workflowRow).toBeVisible();
      await workflowRow.getByRole('button', { name: 'Review' }).click();

      const reviewDialog = page.getByRole('dialog', { name: 'Workflow Review' });
      await expect(reviewDialog).toBeVisible();
      await expect(reviewDialog.getByText(runId)).toBeVisible();
      await reviewDialog.getByLabel('Comment').fill('HRBP acknowledges end date change');
      await reviewDialog.getByRole('button', { name: 'Approve' }).click();
      await expect(reviewDialog).toBeHidden();
    });

    await stepPaced(page,'PMO verifies allocation end date updated on project', async () => {
      await relogin(page, 'pmo.user');
      await page.goto(projectUrl);
      await expect(page.getByRole('heading', { name: projectName })).toBeVisible();
      await expect(page.getByRole('cell', { name: endDateValue })).toBeVisible();
    });
  });
});
