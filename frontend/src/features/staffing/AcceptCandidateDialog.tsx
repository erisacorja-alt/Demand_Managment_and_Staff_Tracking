import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import { parseAllocationConflict } from '@features/allocation/allocationApi';
import useAuthStore from '@store/authStore';
import { UserRole } from '../../types/enums';
import type { AllocationConflictDetails } from '../../types/allocation.types';
import type {
  AcceptCandidateInput,
  AcceptCandidateResponse,
  StaffingCandidate,
  StaffingRequest
} from '../../types/staffing.types';
import { useAcceptStaffingCandidate } from './staffingApi';
import { getApiErrorInfo } from './staffingRules';

interface AcceptCandidateDialogProps {
  open: boolean;
  request: StaffingRequest | null;
  candidate: StaffingCandidate | null;
  onClose: () => void;
  onAccepted?: (result: AcceptCandidateResponse) => void;
}

interface FormState {
  roleName: string;
  allocationPct: string;
  startDate: string;
  endDate: string;
  comment: string;
  overrideReason: string;
}

const buildInitialForm = (request: StaffingRequest | null): FormState => ({
  roleName: request?.requestedRole ?? '',
  allocationPct: request ? String(request.allocationPct) : '100',
  startDate: request?.startDate ?? '',
  endDate: request?.endDate ?? '',
  comment: '',
  overrideReason: ''
});

const AcceptCandidateDialog = ({
  open,
  request,
  candidate,
  onClose,
  onAccepted
}: AcceptCandidateDialogProps): JSX.Element => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const role = useAuthStore((state) => state.user?.role);
  const canOverride = role === UserRole.ADMIN || role === UserRole.PMO;
  const acceptCandidate = useAcceptStaffingCandidate();

  const [form, setForm] = useState<FormState>(buildInitialForm(request));
  const [conflict, setConflict] = useState<AllocationConflictDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(buildInitialForm(request));
      setConflict(null);
      setError(null);
    }
  }, [open, request?.id, candidate?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (key: keyof FormState, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (withOverride: boolean) => {
    if (!request || !candidate) {
      return;
    }
    setError(null);

    const pct = Number(form.allocationPct);
    if (!Number.isInteger(pct) || pct < 1 || pct > 100) {
      setError('Allocation % must be a whole number between 1 and 100.');
      return;
    }
    if (!form.startDate) {
      setError('Start date is required.');
      return;
    }
    if (form.endDate && form.endDate < form.startDate) {
      setError('End date must be on or after the start date.');
      return;
    }
    if (withOverride && !form.overrideReason.trim()) {
      setError('Override reason is required.');
      return;
    }

    const payload: AcceptCandidateInput = {
      allocationPct: pct,
      startDate: form.startDate,
      endDate: form.endDate || undefined,
      roleName: form.roleName.trim() || undefined,
      comment: form.comment.trim() || undefined,
      override: withOverride || undefined,
      reason: withOverride ? form.overrideReason.trim() : undefined
    };

    try {
      const result = await acceptCandidate.mutateAsync({
        requestId: request.id,
        candidateId: candidate.id,
        payload
      });
      onAccepted?.(result);
    } catch (mutationError) {
      const info = getApiErrorInfo(mutationError, 'Unable to accept the candidate.');
      const details = info.status === 400 ? parseAllocationConflict(mutationError) : null;
      const isConflict = Boolean(details && (details.violatingDate || details.totalAllocationPct !== undefined));

      if (isConflict && details) {
        setConflict(details);
        return;
      }
      setConflict(null);
      setError(info.message);
    }
  };

  const pending = acceptCandidate.isPending;
  const overrideMode = Boolean(conflict) && canOverride;

  return (
    <Dialog open={open} onClose={pending ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>{overrideMode ? 'Accept candidate — override required' : 'Accept candidate'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Accepting creates an allocation for {candidate?.employeeName ?? 'the candidate'} on{' '}
            {request?.projectName ?? 'the project'}.
          </Typography>
          {error ? <Alert severity="error">{error}</Alert> : null}
          {conflict ? (
            <Alert severity="warning">
              {conflict.message}
              {conflict.violatingDate ? ` (date: ${conflict.violatingDate})` : ''}
              {conflict.totalAllocationPct !== undefined && conflict.capacityPct !== undefined
                ? ` — ${conflict.totalAllocationPct}% vs ${conflict.capacityPct}% capacity`
                : ''}
              {canOverride ? (
                <>
                  <br />
                  Enter an override reason below, then click <strong>Override &amp; Accept</strong> to continue.
                </>
              ) : null}
            </Alert>
          ) : null}

          <TextField label="Employee" value={candidate?.employeeName ?? ''} disabled fullWidth />
          <TextField
            label="Project"
            value={request ? `${request.projectName} (${request.projectCode})` : ''}
            disabled
            fullWidth
          />
          <TextField
            label="Role on project"
            value={form.roleName}
            onChange={(event) => update('roleName', event.target.value)}
            fullWidth
          />
          <TextField
            label="Allocation %"
            type="number"
            inputProps={{ min: 1, max: 100 }}
            value={form.allocationPct}
            onChange={(event) => update('allocationPct', event.target.value)}
            required
            fullWidth
          />
          <TextField
            label="Start date"
            type="date"
            InputLabelProps={{ shrink: true }}
            value={form.startDate}
            onChange={(event) => update('startDate', event.target.value)}
            required
            fullWidth
          />
          <TextField
            label="End date"
            type="date"
            InputLabelProps={{ shrink: true }}
            value={form.endDate}
            onChange={(event) => update('endDate', event.target.value)}
            fullWidth
          />
          <TextField
            label="Comment"
            multiline
            minRows={2}
            value={form.comment}
            onChange={(event) => update('comment', event.target.value)}
            fullWidth
          />

          {overrideMode ? (
            <TextField
              label="Override reason"
              multiline
              minRows={2}
              autoFocus
              value={form.overrideReason}
              onChange={(event) => update('overrideReason', event.target.value)}
              required
              fullWidth
              helperText="Mandatory when overriding an allocation conflict"
            />
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        {overrideMode ? (
          <Button variant="contained" color="warning" onClick={() => void submit(true)} disabled={pending}>
            {pending ? 'Saving…' : 'Override & Accept'}
          </Button>
        ) : (
          <Button variant="contained" onClick={() => void submit(false)} disabled={pending}>
            {pending ? 'Saving…' : 'Accept'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default AcceptCandidateDialog;
