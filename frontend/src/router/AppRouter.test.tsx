import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AppRouter from './AppRouter';
import { useAuthStore } from '@store/authStore';
import { UserRole } from '../types/enums';
import { theme } from '../theme/theme';
import { ToastProvider } from '../lib/ToastProvider';

const renderRouter = (initialEntry: string): void => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false
      },
      mutations: {
        retry: false
      }
    }
  });

  render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter initialEntries={[initialEntry]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <AppRouter />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
};

const authenticateAs = (role: UserRole): void => {
  useAuthStore.setState({
    token: 'token',
    user: {
      id: 'user-1',
      username: 'demo.user',
      email: 'demo@example.com',
      role,
      employeeId: 'employee-1'
    }
  });
};

describe('AppRouter', () => {
  beforeEach(() => {
    useAuthStore.setState({ token: null, user: null });
  });

  it('redirects unauthenticated users to login', async () => {
    renderRouter('/dashboard');

    expect(await screen.findByRole('button', { name: /sign in/i }, { timeout: 5000 })).toBeInTheDocument();
  });

  it('redirects authenticated users without the required role to dashboard', async () => {
    authenticateAs(UserRole.EMPLOYEE);

    renderRouter('/skills');

    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });

  it('renders protected pages for allowed roles', async () => {
    authenticateAs(UserRole.ADMIN);

    renderRouter('/skills');

    expect(await screen.findByRole('heading', { name: 'Skill Catalog' }, { timeout: 4000 })).toBeInTheDocument();
  });

  it('renders My Team for line managers and admins', async () => {
    authenticateAs(UserRole.LINE_MANAGER);

    renderRouter('/my-team');

    expect(await screen.findByRole('heading', { name: 'My Team' })).toBeInTheDocument();

    cleanup();
    authenticateAs(UserRole.ADMIN);

    renderRouter('/my-team');

    expect(await screen.findByRole('heading', { name: 'My Team' })).toBeInTheDocument();
  });

  it('renders workforce dashboard for PMO', async () => {
    authenticateAs(UserRole.PMO);

    renderRouter('/workforce/dashboard');

    expect(await screen.findByRole('heading', { name: 'Workforce Dashboard' }, { timeout: 4000 })).toBeInTheDocument();
  });

  it('renders my assignments for employees', async () => {
    authenticateAs(UserRole.EMPLOYEE);

    renderRouter('/my-assignments');

    expect(await screen.findByRole('heading', { name: 'My Assignments' }, { timeout: 4000 })).toBeInTheDocument();
  });
});
