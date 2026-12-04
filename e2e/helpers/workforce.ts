import { expect, type Locator, type Page } from '@playwright/test';
import { pace } from './pace';

export const EMPLOYEE_ONE_ID = 'e0000000-0000-0000-0000-000000000003';
export const EMPLOYEE_TWO_ID = 'e0000000-0000-0000-0000-000000000004';

export async function createClient(page: Page, clientName: string): Promise<void> {
  await page.getByRole('link', { name: 'Projects' }).click();
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();
  await page.getByRole('button', { name: 'New Client' }).click();
  const clientDialog = page.getByRole('dialog', { name: 'Create Client' });
  await expect(clientDialog).toBeVisible();
  await clientDialog.getByLabel('Client Name').fill(clientName);
  await clientDialog.getByRole('button', { name: 'Create' }).click();
  await expect(clientDialog).toBeHidden();
  await pace(page);
}

async function fillProjectFields(
  projectDialog: ReturnType<Page['getByRole']>,
  page: Page,
  projectName: string,
  projectCode: string,
  clientName?: string
): Promise<void> {
  if (clientName) {
    await projectDialog.getByLabel('Client').click();
    await page.getByRole('option', { name: new RegExp(clientName) }).first().click();
  }
  await projectDialog.getByRole('textbox', { name: 'Name' }).fill(projectName);
  await projectDialog.getByRole('textbox', { name: 'Code' }).fill(projectCode);
}

export async function fillCreateProjectDialog(
  page: Page,
  projectName: string,
  projectCode: string,
  clientName?: string
): Promise<void> {
  const projectDialog = page.getByRole('dialog', { name: 'Create Project' });
  await expect(projectDialog).toBeVisible();
  await fillProjectFields(projectDialog, page, projectName, projectCode, clientName);
  await projectDialog.getByRole('button', { name: 'Create' }).click();
  await expect(projectDialog).toBeHidden();
}

export async function createClientAndProject(
  page: Page,
  clientName: string,
  projectName: string,
  projectCode: string
): Promise<string> {
  await createClient(page, clientName);
  await fillCreateProjectDialog(page, projectName, projectCode);
  await expect(page).toHaveURL(/\/workforce\/projects\/[0-9a-f-]+$/i);
  await pace(page);
  return page.url();
}

export async function createAdditionalProject(
  page: Page,
  clientName: string,
  projectName: string,
  projectCode: string
): Promise<string> {
  await page.getByRole('link', { name: 'Projects' }).click();
  await page.getByRole('button', { name: 'New Project' }).click();
  await fillCreateProjectDialog(page, projectName, projectCode, clientName);
  await expect(page).toHaveURL(/\/workforce\/projects\/[0-9a-f-]+$/i);
  await pace(page);
  return page.url();
}

export async function confirmAllocationDialog(
  allocationDialog: Locator,
  options: { overrideReason?: string } = {}
): Promise<void> {
  const overrideReason =
    options.overrideReason ?? 'Prior allocations from earlier runs — PMO override';

  await allocationDialog.getByRole('button', { name: /^Create$/ }).click();

  const overrideButton = allocationDialog.getByRole('button', { name: 'Override & Create' });

  // After Create: either succeeds immediately or overallocation shows override UI
  await expect
    .poll(
      async () => {
        if (!(await allocationDialog.isVisible())) {
          return 'closed';
        }
        if (await overrideButton.isVisible()) {
          return 'override';
        }
        return 'waiting';
      },
      { timeout: 20_000 }
    )
    .not.toBe('waiting');

  if (await allocationDialog.isVisible()) {
    await expect(overrideButton).toBeVisible();
    await allocationDialog.getByLabel('Override reason').fill(overrideReason);
    await overrideButton.click();
    await expect(allocationDialog).toBeHidden({ timeout: 20_000 });
  }

  await pace(allocationDialog.page());
}

export async function createAllocationOnCurrentProject(
  page: Page,
  options: {
    pct: number;
    role?: string;
    employeeSearch?: string;
    employeeOption?: string;
    employeeCellName?: string;
    overrideReason?: string;
  }
): Promise<void> {
  const employeeSearch = options.employeeSearch ?? 'Employee';
  const employeeOption = options.employeeOption ?? 'Employee One (EMP003)';
  const employeeCellName = options.employeeCellName ?? 'Employee One';
  const role = options.role ?? 'Developer';

  await page.getByRole('button', { name: 'Add Allocation' }).click();
  const allocationDialog = page.getByRole('dialog', { name: 'Create Allocation' });
  await expect(allocationDialog).toBeVisible();
  const employeeField = allocationDialog.getByRole('combobox', { name: 'Employee' });
  await employeeField.click();
  await employeeField.fill(employeeSearch);
  await page.getByRole('option', { name: employeeOption }).click();
  await allocationDialog.getByRole('textbox', { name: 'Role on project' }).fill(role);
  await allocationDialog.getByRole('spinbutton', { name: 'Allocation %' }).fill(String(options.pct));
  await confirmAllocationDialog(allocationDialog, {
    overrideReason: options.overrideReason
  });

  await expect(page.getByRole('cell', { name: employeeCellName })).toBeVisible();
  await pace(page);
}

export async function navigateToEmployeeOneDetail(page: Page, projectName?: string): Promise<void> {
  await page.goto(`/employees/${EMPLOYEE_ONE_ID}`);
  await expect(page.getByRole('heading', { name: 'Project Allocations' })).toBeVisible();
  if (projectName) {
    await expect(page.getByRole('cell', { name: projectName })).toBeVisible({ timeout: 30_000 });
  }
}

export async function navigateToEmployeeOneAsManager(page: Page, projectName?: string): Promise<void> {
  await page.getByRole('link', { name: 'My Team' }).click();
  await expect(page.getByRole('heading', { name: 'My Team' })).toBeVisible();
  await page.getByLabel('Search').fill('EMP003');
  await page.getByRole('row', { name: /Employee One/i }).click();
  await navigateToEmployeeOneDetail(page, projectName);
}

export async function openNotificationMenu(page: Page): Promise<void> {
  await page.locator('.MuiBadge-root button').click();
  await expect(page.getByText('Notifications')).toBeVisible();
}
