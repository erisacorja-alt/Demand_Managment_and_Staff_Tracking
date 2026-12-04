import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { server } from '@mocks/server';
import { buildMockRequest } from '@mocks/staffingHandlers';
import { API_BASE_URL } from '../../../api/apiBaseUrl';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { StaffingRequestStatus } from '../../../types/enums';
import StaffingCandidatesPage from './index';

const renderMatches = (id = 'req-1') =>
  renderWithProviders(
    <Routes>
      <Route path="/workforce/staffing/:id/matches" element={<StaffingCandidatesPage />} />
    </Routes>,
    { initialEntries: [`/workforce/staffing/${id}/matches`] }
  );

vi.setConfig({ testTimeout: 20000 });

describe('StaffingCandidatesPage', () => {
  it('renders match cards with recommendation, missing skills, availability and seniority', async () => {
    renderMatches();

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('Grace Hopper')).toBeInTheDocument();
    expect(screen.getByText('Recommended')).toBeInTheDocument();
    expect(screen.getByText('Missing mandatory skill')).toBeInTheDocument();
    expect(screen.getByText(/Missing: Java \(needs L3, mandatory\)/)).toBeInTheDocument();
    expect(screen.getByText('Availability below requested allocation')).toBeInTheDocument();
    expect(screen.getByText('Seniority differs (current: Junior)')).toBeInTheDocument();
    expect(screen.getByText(/planned leave is not considered/i)).toBeInTheDocument();
  });

  it('shortlists a recommended candidate directly and shows the already-shortlisted state', async () => {
    const user = userEvent.setup();
    renderMatches();

    await user.click(await screen.findByRole('button', { name: 'Add Ada Lovelace to shortlist' }));

    expect(await screen.findByRole('button', { name: 'Ada Lovelace already shortlisted' })).toBeDisabled();
  });

  it('demands an exception note before shortlisting a non-recommended candidate', async () => {
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post(`${API_BASE_URL}/api/staffing-requests/req-1/candidates`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 'cand-9' }, { status: 201 });
      })
    );
    const user = userEvent.setup();
    renderMatches();

    await user.click(await screen.findByRole('button', { name: 'Add Grace Hopper to shortlist' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(body).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Add to shortlist' }));
    expect(screen.getByText(/exception note is required/i)).toBeInTheDocument();
    expect(body).toBeNull();

    await user.type(screen.getByRole('textbox', { name: /exception note/i }), 'Learns fast, PM vouches for her');
    await user.click(screen.getByRole('button', { name: 'Add to shortlist' }));

    await waitFor(() =>
      expect(body).toEqual({ employeeId: 'emp-2', exceptionNote: 'Learns fast, PM vouches for her' })
    );
  });

  it('sends the min-match and fits-allocation filters to the API', async () => {
    const queries: Record<string, string | null>[] = [];
    server.use(
      http.get(`${API_BASE_URL}/api/staffing-requests/req-1/matches`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        queries.push({ minMatchPct: params.get('minMatchPct'), onlyFitsAllocation: params.get('onlyFitsAllocation') });
        return HttpResponse.json({ content: [], page: { size: 12, number: 0, totalElements: 0, totalPages: 0 } });
      })
    );
    const user = userEvent.setup();
    renderMatches();
    expect(await screen.findByText('No eligible candidates match these filters.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Min match %'), '80');
    await user.click(screen.getByRole('checkbox', { name: /only fits requested allocation/i }));

    await waitFor(() =>
      expect(queries[queries.length - 1]).toEqual({ minMatchPct: '80', onlyFitsAllocation: 'true' })
    );
  });

  it('is read-only for FILLED requests', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/staffing-requests/req-1`, () =>
        HttpResponse.json(buildMockRequest({ status: StaffingRequestStatus.FILLED, acceptedCount: 2, remainingCount: 0 }))
      )
    );
    renderMatches();

    expect(await screen.findByText(/This request is Filled/)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Add Ada Lovelace to shortlist' })).toBeDisabled();
  });

  it('shows an error state with retry when matching fails', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/staffing-requests/req-1/matches`, () =>
        HttpResponse.json({ message: 'boom' }, { status: 500 })
      )
    );
    renderMatches();

    expect(await screen.findByText('Unable to load candidate matches.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
