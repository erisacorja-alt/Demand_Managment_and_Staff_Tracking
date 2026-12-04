import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField
} from '@mui/material';
import type { Allocation } from '../../types/allocation.types';
import { useEndAllocation } from './allocationApi';
import EngagementSkillsPanel from './EngagementSkillsPanel';

interface AllocationEndDialogProps {
  open: boolean;
  allocation: Allocation | null;
  onClose: () => void;
}

const AllocationEndDialog = ({ open, allocation, onClose }: AllocationEndDialogProps): JSX.Element => {
  const endAllocation = useEndAllocation();
  const [step, setStep] = useState<'skills' | 'end'>('skills');
  const [effectiveEndDate, setEffectiveEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setStep('skills');
    setEffectiveEndDate(new Date().toISOString().slice(0, 10));
    setReason('');
    setError(null);
  }, [open, allocation?.id]);

  const requiresReason =
    Boolean(effectiveEndDate) && effectiveEndDate < new Date().toISOString().slice(0, 10);

  const handleSubmit = async () => {
    if (!allocation) {
      return;
    }
    if (!effectiveEndDate) {
      setError('Effective end date is required.');
      return;
    }
    if (requiresReason && !reason.trim()) {
      setError('Reason is required when backdating the end date.');
      return;
    }

    try {
      await endAllocation.mutateAsync({
        id: allocation.id,
        payload: {
          effectiveEndDate,
          reason: reason.trim() || undefined
        }
      });
      onClose();
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : 'Unable to end allocation.');
    }
  };

  if (!allocation) {
    return <></>;
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth={step === 'skills' ? 'md' : 'sm'}>
      <DialogTitle>{step === 'skills' ? 'Confirm Engagement Skills' : 'End Allocation'}</DialogTitle>
      <DialogContent>
        {step === 'skills' ? (
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity="info">
              Before ending this allocation, confirm the skills used by {allocation.employeeName} on{' '}
              {allocation.projectName}.
            </Alert>
            <EngagementSkillsPanel
              allocationId={allocation.id}
              employeeName={allocation.employeeName}
              projectName={allocation.projectName}
              lifecycleStatus={allocation.lifecycleStatus}
            />
          </Stack>
        ) : (
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            <Alert severity="info">
              Ending allocation for {allocation.employeeName} on {allocation.projectName}.
            </Alert>
            <TextField
              label="Effective end date"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={effectiveEndDate}
              onChange={(event) => setEffectiveEndDate(event.target.value)}
              required
            />
            <TextField
              label="Reason"
              multiline
              minRows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              required={requiresReason}
              helperText={requiresReason ? 'Required when end date is in the past' : 'Optional'}
            />
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        {step === 'skills' ? (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="contained" onClick={() => setStep('end')}>
              Continue to End
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => setStep('skills')}>Back</Button>
            <Button onClick={onClose}>Cancel</Button>
            <Button color="warning" onClick={handleSubmit} disabled={endAllocation.isPending}>
              {endAllocation.isPending ? 'Ending…' : 'End Allocation'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default AllocationEndDialog;
