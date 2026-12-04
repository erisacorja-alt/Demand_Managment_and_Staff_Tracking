import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import { StaffingCandidateOutcome } from '../../types/enums';
import type { StaffingCandidate } from '../../types/staffing.types';
import { formatEnumLabel, getLegalOutcomeTargets } from './staffingRules';

interface CandidateOutcomeDialogProps {
  open: boolean;
  candidate: StaffingCandidate | null;
  onClose: () => void;
  onConfirm: (outcome: StaffingCandidateOutcome, note?: string) => void | Promise<void>;
  loading?: boolean;
  error?: string | null;
}

const CandidateOutcomeDialog = ({
  open,
  candidate,
  onClose,
  onConfirm,
  loading = false,
  error
}: CandidateOutcomeDialogProps): JSX.Element => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [outcome, setOutcome] = useState<StaffingCandidateOutcome | ''>('');
  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const options = candidate ? getLegalOutcomeTargets(candidate.outcome) : [];

  useEffect(() => {
    if (open) {
      setOutcome('');
      setNote('');
      setValidationError(null);
    }
  }, [open, candidate?.id]);

  const handleConfirm = () => {
    if (!outcome) {
      setValidationError('Select the new outcome.');
      return;
    }
    if (outcome === StaffingCandidateOutcome.REJECTED && !note.trim()) {
      setValidationError('A note is required to reject a candidate.');
      return;
    }
    setValidationError(null);
    void onConfirm(outcome, note.trim() || undefined);
  };

  const noteRequired = outcome === StaffingCandidateOutcome.REJECTED;

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>Update outcome{candidate ? ` — ${candidate.employeeName}` : ''}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {candidate ? (
            <Typography variant="body2" color="text.secondary">
              Current outcome: {formatEnumLabel(candidate.outcome)}
            </Typography>
          ) : null}
          {error ? <Alert severity="error">{error}</Alert> : null}
          {validationError ? <Alert severity="warning">{validationError}</Alert> : null}
          <TextField
            select
            label="New outcome"
            value={outcome}
            onChange={(event) => setOutcome(event.target.value as StaffingCandidateOutcome)}
            required
            fullWidth
            helperText="Accepting a candidate is done with the Accept action, which creates the allocation."
          >
            {options.map((option) => (
              <MenuItem key={option} value={option}>
                {formatEnumLabel(option)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            required={noteRequired}
            multiline
            minRows={2}
            fullWidth
            helperText={noteRequired ? 'Mandatory when rejecting a candidate.' : 'Optional.'}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button variant="contained" onClick={handleConfirm} disabled={loading || options.length === 0}>
          {loading ? 'Saving…' : 'Save outcome'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CandidateOutcomeDialog;
