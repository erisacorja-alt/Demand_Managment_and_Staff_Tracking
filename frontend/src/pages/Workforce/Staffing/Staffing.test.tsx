import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router-dom';
import { server } from '@mocks/server';
import { API_BASE_URL } from '../../../api/apiBaseUrl';
import { renderWithProviders } from '../../../test/renderWithProviders';
import StaffingRequestListPage from './index';

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

const renderList = (entry = '/workforce/staffing') =>
  renderWithProviders(
    <Routes>
      <Route path="/workforce/staffing" element={<StaffingRequestListPage />} />
      <Route path="/workforce/staffing/:id" element={<LocationDisplay />} />
    </Routes>,
    { initialEntries: [entry] }
  );

vi.setConfig({ testTimeout: 20000 });

describe('StaffingRequestListPage', () => {
  it('renders requests with fill progress and status, and opens the detail on row click', async () => {
    const user = userEvent.setup();
    renderList();

    expect(await screen.findByText('Backend Developer')).toBeInTheDocument();
    expect(screen.getByText('Frontend Developer')).toBeInTheDocument();
    expect(screen.getByText('1/2 filled')).toBeInTheDocument();
    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();

    await user.click(screen.getByText('Backend Developer'));
    expect(await screen.findByTestId('location')).toHaveTextContent('/workforce/staffing/req-1');
  });

  it('hydrates filters from the URL and sends them to the API', async () => {
    const seen: Record<string, string | null>[] = [];
    server.use(
      http.get(`${API_BASE_URL}/api/staffing-requests`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        seen.push({
          status: params.get('status'),
          fillState: params.get('fillState'),
          search: params.get('search'),
          startFrom: params.get('startFrom'),
          startTo: params.get('startTo')
        });
        return HttpResponse.json({ content: [], page: { size: 20, number: 0, totalElements: 0, totalPages: 0 } });
      })
    );
    renderList('/workforce/staffing?status=OPEN&fillState=NOT_STARTED&search=java&startFrom=2026-12-01&startTo=2026-12-31');

    expect(await screen.findByText('No staffing requests yet.')).toBeInTheDocument();
    expect(seen[seen.length - 1]).toEqual({
      status: 'OPEN',
      fillState: 'NOT_STARTED',
      search: 'java',
      startFrom: '2026-12-01',
      startTo: '2026-12-31'
    });
    expect(screen.getByLabelText('Search')).toHaveValue('java');
  });

  it('applies the status filter chosen in the UI', async () => {
    const statuses: (string | null)[] = [];
    server.use(
      http.get(`${API_BASE_URL}/api/staffing-requests`, ({ request }) => {
        statuses.push(new URL(request.url).searchParams.get('status'));
        return HttpResponse.json({ content: [], page: { size: 20, number: 0, totalElements: 0, totalPages: 0 } });
      })
    );
    const user = userEvent.setup();
    renderList();
    await screen.findByText('No staffing requests yet.');

    await user.click(screen.getByRole('combobox', { name: /status/i }));
    await user.click(screen.getByRole('option', { name: 'Filled' }));

    await waitFor(() => expect(statuses).toContain('FILLED'));
  });

  it('shows an error state when the API fails', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/staffing-requests`, () =>
        HttpResponse.json({ message: 'boom' }, { status: 500 })
      )
    );
    renderList();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
