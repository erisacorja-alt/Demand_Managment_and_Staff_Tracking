import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AppRouter from '../router/AppRouter';
import { useAuthStore } from '@store/authStore';
import { UserRole } from '../types/enums';
import { theme } from '../theme/theme';
import { ToastProvider } from '../lib/ToastProvider';
// Lazy-loaded routes can exceed the 1s findBy default on slow machines.
const LAZY_ROUTE_TIMEOUT_MS = 8000;
const TEST_TIMEOUT_MS = 15000;

interface RouteCase {
  role: UserRole;
  path: string;
  heading: string | RegExp;
}
const ROUTE_CASES: RouteCase[] = [
  { role: UserRole.ADMIN, path: '/dashboard', heading: /welcome back/i },
  { role: UserRole.ADMIN, path: '/skills', heading: 'Skill Catalog' },
  { role: UserRole.ADMIN, path: '/workforce/dashboard', heading: 'Workforce Dashboard' },
  { role: UserRole.ADMIN, path: '/workforce/projects', heading: 'Projects' },
  { role: UserRole.ADMIN, path: '/workforce/bench', heading: 'Bench' },
  { role: UserRole.ADMIN, path: '/workforce/availability', heading: 'Availability' },
  { role: UserRole.ADMIN, path: '/workforce/import', heading: 'Workforce Import' },
  { role: UserRole.ADMIN, path: '/workforce/workflows', heading: 'Workflows' },
  { role: UserRole.PMO, path: '/workforce/dashboard', heading: 'Workforce Dashboard' },
  { role: UserRole.ADMIN, path: '/workforce/staffing', heading: 'Staffing Requests' },
  { role: UserRole.PMO, path: '/workforce/staffing', heading: 'Staffing Requests' },
  { role: UserRole.PMO, path: '/workforce/staffing/dashboard', heading: 'Staffing Dashboard' },
  { role: UserRole.PMO, path: '/workforce/staffing/new', heading: 'New staffing request' },
  { role: UserRole.PMO, path: '/workforce/staffing/req-1', heading: 'Backend Developer @ Automation Project' },
  { role: UserRole.PMO, path: '/workforce/staffing/req-1/edit', heading: 'Edit staffing request' },
  { role: UserRole.PMO, path: '/workforce/staffing/req-1/matches', heading: 'Find candidates' },
  { role: UserRole.LINE_MANAGER, path: '/my-team', heading: 'My Team' },
  { role: UserRole.LINE_MANAGER, path: '/workforce/workflows', heading: 'Workflows' },
  { role: UserRole.HR_BUSINESS_PARTNER, path: '/workforce/projects', heading: 'Projects' },
  { role: UserRole.EMPLOYEE, path: '/my-skills', heading: 'My Skills' },
  { role: UserRole.EMPLOYEE, path: '/my-assignments', heading: 'My Assignments' }
];

const REDIRECT_ROLES = [UserRole.LINE_MANAGER, UserRole.HR, UserRole.HR_BUSINESS_PARTNER, UserRole.EMPLOYEE];
const STAFFING_PATHS = [
  '/workforce/staffing',
  '/workforce/staffing/dashboard',
  '/workforce/staffing/new',
  '/workforce/staffing/req-1',
  '/workforce/staffing/req-1/matches'
];
const REDIRECT_CASES = REDIRECT_ROLES.flatMap((role) => STAFFING_PATHS.map((path) => ({ role, path })));

const renderRoute = (role: UserRole, path: string): void => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  });

  useAuthStore.setState({
    token: 'automation-token',
    user: {
      id: 'automation-user',
      username: 'automation.user',
      email: 'automation@example.com',
      role,
      employeeId: 'employee-2'
    }
  });

  render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <AppRouter />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );};

describe('Automation route smoke', () => {
  beforeEach(() => {
    useAuthStore.setState({ token: null, user: null });
  });

  afterEach(() => {
    cleanup();
  });

  it.each(ROUTE_CASES)(
    'renders $heading for $role at $path',
    async ({ role, path, heading }) => {
      renderRoute(role, path);
      expect(
        await screen.findByRole('heading', { name: heading }, { timeout: LAZY_ROUTE_TIMEOUT_MS })
      ).toBeInTheDocument();
    },
    TEST_TIMEOUT_MS
  );

  it.each(REDIRECT_CASES)(
    'redirects $role away from staffing path $path',
    async ({ role, path }) => {
      renderRoute(role, path);
      expect(
        await screen.findByRole('heading', { name: /welcome back/i }, { timeout: LAZY_ROUTE_TIMEOUT_MS })
      ).toBeInTheDocument();
    },
    TEST_TIMEOUT_MS
  );
});
