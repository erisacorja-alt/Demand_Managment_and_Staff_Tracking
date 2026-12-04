import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { vi } from 'vitest';
import { server } from '@mocks/server';
import { buildMockCandidate, buildMockRequest } from '@mocks/staffingHandlers';
import { useAuthStore } from '@store/authStore';
import { API_BASE_URL } from '../../api/apiBaseUrl';
import { renderWithProviders } from '../../test/renderWithProviders';
import { UserRole } from '../../types/enums';
import AcceptCandidateDialog from './AcceptCandidateDialog';

const ACCEPT_URL = `${API_BASE_URL}/api/staffing-requests/req-1/candidates/cand-1/accept`;

const conflictResponse = () =>
  HttpResponse.json(
    {
      status: 400,
      error: 'Bad Request',
      message: 'Allocation exceeds employee capacity',
      fieldErrors: [
        { field: 'violatingDate', message: '2026-12-20' },
        { field: 'totalAllocationPct', message: '130' },
        { field: 'capacityPct', message: '100' }
      ]
    },
    { status: 400 }
  );

const setRole = (role: UserRole): void => {
  useAuthStore.setState({
    token: 'token',
    user: { id: 'u1', username: 'user', email: 'u@example.com', role, employeeId: 'employee-1' }
  });
};

const renderDialog = (onAccepted = vi.fn()) =>
  renderWithProviders(
    <AcceptCandidateDialog
      open
      request={buildMockRequest()}
      candidate={buildMockCandidate()}
      onClose={vi.fn()}
      onAccepted={onAccepted}
    />
  );

vi.setConfig({ testTimeout: 20000 });

describe('AcceptCandidateDialog', () => {
  it('is prefilled from the request and submits the allocation defaults', async () => {
    setRole(UserRole.PMO);
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post(ACCEPT_URL, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          { candidate: buildMockCandidate({ allocationId: 'alloc-9' }), request: buildMockRequest(), allocationId: 'alloc-9' },
          { status: 201 }
        );
      })
    );
    const onAccepted = vi.fn();
    const user = userEvent.setup();
    renderDialog(onAccepted);

    expect(screen.getByLabelText('Role on project')).toHaveValue('Backend Developer');
    expect(screen.getByLabelText(/allocation %/i)).toHaveValue(100);
    expect(screen.getByLabelText(/start date/i)).toHaveValue('2026-12-15');
    expect(screen.getByLabelText('Employee')).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Accept' }));

    await waitFor(() => expect(onAccepted).toHaveBeenCalled());
    expect(body).toMatchObject({ allocationPct: 100, startDate: '2026-12-15', roleName: 'Backend Developer' });
    expect(body).not.toHaveProperty('override');
  });

  it('shows conflict details and lets ADMIN/PMO override with a mandatory reason', async () => {
    setRole(UserRole.PMO);
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.post(ACCEPT_URL, async ({ request }) => {
        const payload = (await request.json()) as Record<string, unknown>;
        bodies.push(payload);
        if (!payload.override) {
          return conflictResponse();
        }
        return HttpResponse.json(
          { candidate: buildMockCandidate(), request: buildMockRequest(), allocationId: 'alloc-1' },
          { status: 201 }
        );
      })
    );
    const onAccepted = vi.fn();
    const user = userEvent.setup();
    renderDialog(onAccepted);

    await user.click(screen.getByRole('button', { name: 'Accept' }));
    expect(await screen.findByText(/date: 2026-12-20/)).toBeInTheDocument();
    expect(screen.getByText(/130% vs 100% capacity/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Override & Accept' }));
    expect(screen.getByText('Override reason is required.')).toBeInTheDocument();
    expect(bodies).toHaveLength(1);

    await user.type(screen.getByRole('textbox', { name: /override reason/i }), 'Business-critical');
    await user.click(screen.getByRole('button', { name: 'Override & Accept' }));

    await waitFor(() => expect(onAccepted).toHaveBeenCalled());
    expect(bodies[1]).toMatchObject({ override: true, reason: 'Business-critical' });
  });

  it('never offers the override path to roles other than ADMIN/PMO', async () => {
    setRole(UserRole.LINE_MANAGER);
    server.use(http.post(ACCEPT_URL, () => conflictResponse()));
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole('button', { name: 'Accept' }));
    expect(await screen.findByText(/date: 2026-12-20/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /override/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /override reason/i })).not.toBeInTheDocument();
  });

  it('shows state conflicts (409) inline', async () => {
    setRole(UserRole.ADMIN);
    server.use(
      http.post(ACCEPT_URL, () =>
        HttpResponse.json({ status: 409, error: 'Conflict', message: 'Request is already filled' }, { status: 409 })
      )
    );
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole('button', { name: 'Accept' }));
    expect(await screen.findByText('Request is already filled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /override/i })).not.toBeInTheDocument();
  });
});
