import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@store/authStore';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { UserRole } from '../../../types/enums';
import StaffingRequestDetailPage from './index';

const renderDetail = (id: string) => {
  useAuthStore.setState({
    token: 'token',
    user: { id: 'u1', username: 'pmo', email: 'pmo@example.com', role: UserRole.PMO, employeeId: 'employee-1' }
  });
  return renderWithProviders(
    <Routes>
      <Route path="/workforce/staffing/:id" element={<StaffingRequestDetailPage />} />
    </Routes>,
    { initialEntries: [`/workforce/staffing/${id}`] }
  );
};

vi.setConfig({ testTimeout: 20000 });

describe('StaffingRequestDetailPage', () => {
  it('allows editing only while OPEN and offers find candidates / cancel while active', async () => {
    renderDetail('req-2');

    expect(await screen.findByRole('heading', { name: 'Frontend Developer @ Automation Project' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled();
    expect(screen.getAllByRole('button', { name: 'Find candidates' })[0]).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Cancel request' })).toBeEnabled();
  });

  it('cancels a request with a mandatory reason and then becomes read-only', async () => {
    const user = userEvent.setup();
    renderDetail('req-1');

    await user.click(await screen.findByRole('button', { name: 'Cancel request' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel request' }));
    expect(within(dialog).getByText('A cancellation reason is required.')).toBeInTheDocument();

    await user.type(within(dialog).getByRole('textbox', { name: /cancellation reason/i }), 'Budget frozen');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel request' }));

    expect(await screen.findByText(/Budget frozen/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Find candidates' })).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled();
  });

  it('updates a candidate outcome from the shortlist tab', async () => {
    const user = userEvent.setup();
    renderDetail('req-2');

    await user.click(await screen.findByRole('tab', { name: 'Shortlist & outcomes' }));
    await user.click(await screen.findByRole('button', { name: 'Update outcome for Ada Lovelace' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: /new outcome/i }));
    await user.click(screen.getByRole('option', { name: 'Needs Follow Up' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save outcome' }));

    expect(await screen.findByText('Needs Follow Up')).toBeInTheDocument();
  });

  it('accepts the last candidate and the request flips to FILLED', async () => {
    const user = userEvent.setup();
    renderDetail('req-2');

    await user.click(await screen.findByRole('tab', { name: 'Shortlist & outcomes' }));
    await user.click(await screen.findByRole('button', { name: 'Accept Ada Lovelace' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Accept' }));

    expect(await screen.findByText(/All resources are accepted/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Cancel request' })).toBeDisabled();
    expect(await screen.findByRole('link', { name: 'View allocation' })).toBeInTheDocument();
  });
});
