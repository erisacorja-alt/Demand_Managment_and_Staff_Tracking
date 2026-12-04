import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@store/authStore';
import { server } from '@mocks/server';
import { theme } from '../../theme/theme';
import { UserRole } from '../../types/enums';
import EmployeeDetailPage from './index';
import { API_BASE_URL } from '../../api/apiBaseUrl';

const mockEmployee = {
  id: 'employee-1',
  userId: 'user-1',
  employeeNumber: 'EMP001',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  jobTitle: 'Principal Engineer',
  jobProfile: 'Frontend',
  organizationUnit: 'Engineering',
  location: 'Rome',
  managerId: 'employee-3',
  employmentStatus: 'ACTIVE',
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-02T00:00:00.000Z'
};

const renderEmployeeDetail = (initialEntry: string): void => {
  useAuthStore.setState({
    token: 'token',
    user: {
      id: 'user-1',
      username: 'demo.user',
      email: 'demo@example.com',
      role: UserRole.ADMIN,
      employeeId: 'employee-1'
    }
  });

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  });

  render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/employees/:id" element={<EmployeeDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
};

describe('Employee detail page', () => {
  it(
    'validates required fields and creates a new employee',
    async () => {
      const user = userEvent.setup();
    let requestBody: Record<string, unknown> | undefined;

    server.use(
      http.post(`${API_BASE_URL}/api/employees`, async ({ request }) => {
        requestBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ...mockEmployee, ...requestBody, id: 'employee-99' }, { status: 201 });
      }),
      http.get(`${API_BASE_URL}/api/employees/employee-99`, () =>
        HttpResponse.json({ ...mockEmployee, id: 'employee-99', firstName: 'Grace', lastName: 'Hopper', employeeNumber: 'EMP099', email: 'grace@example.com' })
      )
    );

    renderEmployeeDetail('/employees/new');

    await user.click(await screen.findByRole('button', { name: /save/i }));

    expect(await screen.findAllByText('Required')).toHaveLength(4);

    await user.type(screen.getByLabelText(/employee number/i), 'EMP099');
    await user.type(screen.getByLabelText(/first name/i), 'Grace');
    await user.type(screen.getByLabelText(/last name/i), 'Hopper');
    await user.type(screen.getByLabelText(/email/i), 'grace@example.com');
    await user.click(screen.getByRole('button', { name: /save/i }));

      await waitFor(() => {
        expect(requestBody).toMatchObject({
          employeeNumber: 'EMP099',
          firstName: 'Grace',
          lastName: 'Hopper',
          email: 'grace@example.com'
        });
      });
    },
    20000
  );

  it(
    'loads an employee, allows editing, and saves updates',
    async () => {
      const user = userEvent.setup();
    let requestBody: Record<string, unknown> | undefined;

    server.use(
      http.get(`${API_BASE_URL}/api/employees/employee-1`, () => HttpResponse.json(mockEmployee)),
      http.put(`${API_BASE_URL}/api/employees/employee-1`, async ({ request }) => {
        requestBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ...mockEmployee, ...requestBody });
      })
    );

    renderEmployeeDetail('/employees/employee-1');

    expect(await screen.findByText('Principal Engineer', {}, { timeout: 4000 })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /edit/i }));

    const jobTitleInput = screen.getByLabelText(/job title/i);
    await user.clear(jobTitleInput);
    await user.type(jobTitleInput, 'Engineering Manager');
    await user.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(
      () => {
        expect(requestBody).toMatchObject({ jobTitle: 'Engineering Manager' });
      },
      { timeout: 4000 }
    );

      expect(await screen.findByText('Engineering Manager', {}, { timeout: 4000 })).toBeInTheDocument();
      expect(screen.getByText(/no skills data available/i)).toBeInTheDocument();
    },
    20000
  );
});
