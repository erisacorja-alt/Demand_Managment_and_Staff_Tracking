import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { ThemeProvider } from '@mui/material';
import { theme } from '../../theme/theme';
import { StaffingCandidateOutcome } from '../../types/enums';
import { buildMockCandidate } from '@mocks/staffingHandlers';
import CandidateOutcomeDialog from './CandidateOutcomeDialog';
import CancelRequestDialog from './CancelRequestDialog';
import ExceptionNoteDialog from './ExceptionNoteDialog';
import MatchBadge from './MatchBadge';
import { readPageMeta } from './staffingApi';
import { canAcceptCandidate, getLegalOutcomeTargets, isRecommendedMatch } from './staffingRules';

const withTheme = (ui: JSX.Element) => render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

vi.setConfig({ testTimeout: 20000 });

describe('MatchBadge / recommendation rule', () => {
  it('recommends only at >= 80% with no missing mandatory skill', () => {
    expect(isRecommendedMatch(79.99, false)).toBe(false);
    expect(isRecommendedMatch(80, false)).toBe(true);
    expect(isRecommendedMatch(100, true)).toBe(false);
  });

  it('shows Recommended at the threshold', () => {
    withTheme(<MatchBadge matchPercentage={80} missingMandatory={false} />);
    expect(screen.getByText('80% match')).toBeInTheDocument();
    expect(screen.getByText('Recommended')).toBeInTheDocument();
    expect(screen.queryByText('Missing mandatory skill')).not.toBeInTheDocument();
  });

  it('does not show Recommended below the threshold', () => {
    withTheme(<MatchBadge matchPercentage={79.99} missingMandatory={false} />);
    expect(screen.queryByText('Recommended')).not.toBeInTheDocument();
  });

  it('blocks Recommended and warns when a mandatory skill is missing, whatever the score', () => {
    withTheme(<MatchBadge matchPercentage={95} missingMandatory />);
    expect(screen.queryByText('Recommended')).not.toBeInTheDocument();
    expect(screen.getByText('Missing mandatory skill')).toBeInTheDocument();
  });
});

describe('candidate transition table', () => {
  it('offers only legal next states and never ACCEPTED through the outcome dialog', () => {
    expect(getLegalOutcomeTargets(StaffingCandidateOutcome.PENDING)).toEqual(['NEEDS_FOLLOW_UP', 'REJECTED']);
    expect(getLegalOutcomeTargets(StaffingCandidateOutcome.NEEDS_FOLLOW_UP)).toEqual(['PENDING', 'REJECTED']);
    expect(getLegalOutcomeTargets(StaffingCandidateOutcome.REJECTED)).toEqual(['PENDING']);
    expect(getLegalOutcomeTargets(StaffingCandidateOutcome.ACCEPTED)).toEqual([]);
    expect(canAcceptCandidate(StaffingCandidateOutcome.PENDING)).toBe(true);
    expect(canAcceptCandidate(StaffingCandidateOutcome.REJECTED)).toBe(false);
    expect(canAcceptCandidate(StaffingCandidateOutcome.ACCEPTED)).toBe(false);
  });
});

describe('readPageMeta', () => {
  it('reads both the nested (VIA_DTO) and the flat page shape', () => {
    expect(readPageMeta({ content: [], page: { size: 20, number: 1, totalElements: 41, totalPages: 3 } }).total).toBe(41);
    expect(readPageMeta({ content: [], totalElements: 7, size: 10, number: 0, totalPages: 1 }).total).toBe(7);
    expect(readPageMeta(undefined).total).toBe(0);
  });
});

describe('ExceptionNoteDialog', () => {
  it('requires a note of at least 10 characters', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    withTheme(<ExceptionNoteDialog open employeeName="Grace Hopper" onClose={vi.fn()} onConfirm={onConfirm} />);

    await user.click(screen.getByRole('button', { name: 'Add to shortlist' }));
    expect(screen.getByText(/exception note is required/i)).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    await user.type(screen.getByRole('textbox', { name: /exception note/i }), 'too short');
    await user.click(screen.getByRole('button', { name: 'Add to shortlist' }));
    expect(onConfirm).not.toHaveBeenCalled();

    await user.clear(screen.getByRole('textbox', { name: /exception note/i }));
    await user.type(screen.getByRole('textbox', { name: /exception note/i }), '  Strong referral from the PM  ');
    await user.click(screen.getByRole('button', { name: 'Add to shortlist' }));
    expect(onConfirm).toHaveBeenCalledWith('Strong referral from the PM');
  });
});

describe('CandidateOutcomeDialog', () => {
  it('lists only the legal next outcomes for the candidate', async () => {
    const user = userEvent.setup();
    withTheme(
      <CandidateOutcomeDialog
        open
        candidate={buildMockCandidate({ outcome: StaffingCandidateOutcome.PENDING })}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />
    );

    await user.click(screen.getByRole('combobox', { name: /new outcome/i }));
    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(['Needs Follow Up', 'Rejected']);
  });

  it('requires a note to reject', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    withTheme(
      <CandidateOutcomeDialog open candidate={buildMockCandidate()} onClose={vi.fn()} onConfirm={onConfirm} />
    );

    await user.click(screen.getByRole('combobox', { name: /new outcome/i }));
    await user.click(screen.getByRole('option', { name: 'Rejected' }));
    await user.click(screen.getByRole('button', { name: 'Save outcome' }));
    expect(screen.getByText('A note is required to reject a candidate.')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    await user.type(screen.getByRole('textbox', { name: /note/i }), 'Not available');
    await user.click(screen.getByRole('button', { name: 'Save outcome' }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('REJECTED', 'Not available'));
  });

  it('does not require a note for a follow-up', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    withTheme(
      <CandidateOutcomeDialog open candidate={buildMockCandidate()} onClose={vi.fn()} onConfirm={onConfirm} />
    );

    await user.click(screen.getByRole('combobox', { name: /new outcome/i }));
    await user.click(screen.getByRole('option', { name: 'Needs Follow Up' }));
    await user.click(screen.getByRole('button', { name: 'Save outcome' }));
    expect(onConfirm).toHaveBeenCalledWith('NEEDS_FOLLOW_UP', undefined);
  });
});

describe('CancelRequestDialog', () => {
  it('requires a reason and warns when the request is partially filled', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const request = {
      id: 'req-2',
      requestedRole: 'Frontend Developer',
      projectName: 'Automation Project',
      acceptedCount: 1,
      numberOfResources: 2
    } as Parameters<typeof CancelRequestDialog>[0]['request'];
    withTheme(<CancelRequestDialog open request={request} onClose={vi.fn()} onConfirm={onConfirm} />);

    expect(screen.getByText(/1 of 2 resources were already accepted/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel request' }));
    expect(screen.getByText('A cancellation reason is required.')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    await user.type(screen.getByRole('textbox', { name: /cancellation reason/i }), 'Demand withdrawn');
    await user.click(screen.getByRole('button', { name: 'Cancel request' }));
    expect(onConfirm).toHaveBeenCalledWith('Demand withdrawn');
  });
});
