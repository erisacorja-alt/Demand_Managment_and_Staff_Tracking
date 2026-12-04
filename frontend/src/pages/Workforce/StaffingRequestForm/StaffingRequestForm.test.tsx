import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { server } from '@mocks/server';
import { API_BASE_URL } from '../../../api/apiBaseUrl';
import { renderWithProviders } from '../../../test/renderWithProviders';
import StaffingRequestFormPage from './index';

const projectsPage = {
  content: [{ id: 'proj-1', name: 'Automation Project', code: 'AUTO-001', status: 'ACTIVE', clientId: 'c1', clientName: 'Client' }],
  page: { size: 20, number: 0, totalElements: 1, totalPages: 1 }
};

const renderForm = (path = '/workforce/staffing/new') => {
  server.use(http.get(`${API_BASE_URL}/api/projects`, () => HttpResponse.json(projectsPage)));
  return renderWithProviders(
    <Routes>
      <Route path="/workforce/staffing/new" element={<StaffingRequestFormPage />} />
      <Route path="/workforce/staffing/:id/edit" element={<StaffingRequestFormPage />} />
      <Route path="/workforce/staffing/:id" element={<div>Detail page</div>} />
    </Routes>,
    { initialEntries: [path] }
  );
};

const fillValidForm = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('combobox', { name: /project/i }));
  await user.click(await screen.findByRole('option', { name: 'Automation Project (AUTO-001)' }));
  await user.type(screen.getByLabelText(/requested role/i), 'Frontend Developer');
  fireEvent.change(screen.getByLabelText(/start date/i), { target: { value: '2026-12-15' } });
  await user.click(screen.getByRole('button', { name: 'Add skill' }));
  await user.click(await screen.findByText('TypeScript'));
  await user.click(screen.getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
};

vi.setConfig({ testTimeout: 20000 });

describe('StaffingRequestFormPage', () => {
  it('validates required fields on the client', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(await screen.findByRole('button', { name: 'Create request' }));

    expect(screen.getByText('Project is required.')).toBeInTheDocument();
    expect(screen.getByText('Role is required.')).toBeInTheDocument();
    expect(screen.getByText('Start date is required.')).toBeInTheDocument();
    expect(screen.getByText('At least one required skill is needed.')).toBeInTheDocument();
  });

  it('validates numeric ranges and the end date', async () => {
    const user = userEvent.setup();
    renderForm();

    await screen.findByRole('button', { name: 'Create request' });
    await user.clear(screen.getByLabelText(/number of resources/i));
    await user.type(screen.getByLabelText(/number of resources/i), '0');
    await user.clear(screen.getByLabelText(/allocation %/i));
    await user.type(screen.getByLabelText(/allocation %/i), '101');
    fireEvent.change(screen.getByLabelText(/start date/i), { target: { value: '2026-12-15' } });
    fireEvent.change(screen.getByLabelText(/end date/i), { target: { value: '2026-12-01' } });
    await user.click(screen.getByRole('button', { name: 'Create request' }));

    expect(screen.getByText(/number of resources must be a whole number of at least 1/i)).toBeInTheDocument();
    expect(screen.getByText(/allocation % must be a whole number between 1 and 100/i)).toBeInTheDocument();
    expect(screen.getByText('End date must be on or after the start date.')).toBeInTheDocument();
  });

  it('maps backend fieldErrors onto the form fields', async () => {
    server.use(
      http.post(`${API_BASE_URL}/api/staffing-requests`, () =>
        HttpResponse.json(
          {
            status: 400,
            error: 'Bad Request',
            message: 'Validation failed',
            fieldErrors: [
              { field: 'requestedRole', message: 'Role is not allowed by the server' },
              { field: 'skills[0].requiredLevel', message: 'Level is invalid' }
            ]
          },
          { status: 400 }
        )
      )
    );
    const user = userEvent.setup();
    renderForm();
    await screen.findByRole('button', { name: 'Create request' });

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Create request' }));

    expect(await screen.findByText('Role is not allowed by the server')).toBeInTheDocument();
    expect(screen.getByText('Level is invalid')).toBeInTheDocument();
  });

  it('shows a 409 in an alert and keeps the form', async () => {
    server.use(
      http.post(`${API_BASE_URL}/api/staffing-requests`, () =>
        HttpResponse.json({ status: 409, error: 'Conflict', message: 'Project is closed' }, { status: 409 })
      )
    );
    const user = userEvent.setup();
    renderForm();
    await screen.findByRole('button', { name: 'Create request' });

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Create request' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Project is closed');
    expect(screen.getByLabelText(/requested role/i)).toHaveValue('Frontend Developer');
  });

  it('creates the request and navigates to its detail', async () => {
    let payload: Record<string, unknown> | null = null;
    server.use(
      http.post(`${API_BASE_URL}/api/staffing-requests`, async ({ request }) => {
        payload = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 'req-77' }, { status: 201 });
      })
    );
    const user = userEvent.setup();
    renderForm();
    await screen.findByRole('button', { name: 'Create request' });

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Create request' }));

    expect(await screen.findByText('Detail page')).toBeInTheDocument();
    expect(payload).toMatchObject({
      projectId: 'proj-1',
      requestedRole: 'Frontend Developer',
      numberOfResources: 1,
      allocationPct: 100,
      startDate: '2026-12-15',
      skills: [{ skillId: 'skill-1', requiredLevel: 3, mandatory: false }]
    });
  });

  it('prevents duplicate skills in the picker and lets a skill be removed', async () => {
    const user = userEvent.setup();
    renderForm();
    await screen.findByRole('button', { name: 'Create request' });

    await user.click(screen.getByRole('button', { name: 'Add skill' }));
    await user.click(await screen.findByText('TypeScript'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/already added/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('group', { name: 'Skill TypeScript' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove TypeScript' }));
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Skill TypeScript' })).not.toBeInTheDocument());
  });

  it('is editable only while OPEN', async () => {
    renderForm('/workforce/staffing/req-2/edit');

    expect(await screen.findByText(/can no longer be edited/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/requested role/i)).toBeDisabled();
  });

  it('loads an OPEN request into the form in edit mode', async () => {
    renderForm('/workforce/staffing/req-1/edit');

    expect(await screen.findByDisplayValue('Backend Developer')).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Skill Java' })).toBeInTheDocument();
  });
});
