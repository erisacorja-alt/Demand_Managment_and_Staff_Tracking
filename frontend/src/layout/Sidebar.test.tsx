import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { UserRole } from '../types/enums';
import { useAuthStore } from '@store/authStore';
import Sidebar from './Sidebar';

const renderSidebarForRole = (role: UserRole): void => {
  act(() => {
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
  });

  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Sidebar />
    </MemoryRouter>
  );
};

describe('Sidebar', () => {
  it('shows all navigation items for admin users', () => {
    renderSidebarForRole(UserRole.ADMIN);

    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My Skills' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My Team' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Employees' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skills' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skill Categories' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Certifications' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Import' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Audit Log' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Validation Requests' })).toBeInTheDocument();
  });

  it('shows employee-safe navigation items for employees', () => {
    renderSidebarForRole(UserRole.EMPLOYEE);

    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My Skills' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Certifications' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'My Team' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Employees' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Validation Requests' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Audit Log' })).not.toBeInTheDocument();
  });

  it('shows employees and audit for hr and my team plus validation requests for line managers', () => {
    renderSidebarForRole(UserRole.HR);

    expect(screen.getByRole('link', { name: 'Employees' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Audit Log' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'My Team' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Validation Requests' })).not.toBeInTheDocument();

    cleanup();
    renderSidebarForRole(UserRole.LINE_MANAGER);

    expect(screen.getByRole('link', { name: 'My Team' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Validation Requests' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Employees' })).not.toBeInTheDocument();
  });

  it('shows workforce navigation for pmo users', () => {
    renderSidebarForRole(UserRole.PMO);

    expect(screen.getByRole('link', { name: 'Workforce Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Projects' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bench' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Workforce Import' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Skills' })).not.toBeInTheDocument();
  });

  it('shows projects and bench for hr business partner without workforce dashboard', () => {
    renderSidebarForRole(UserRole.HR_BUSINESS_PARTNER);

    expect(screen.getByRole('link', { name: 'Projects' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bench' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Workforce Dashboard' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Workforce Import' })).not.toBeInTheDocument();
  });
});
