import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import type { StaffingRequest } from '../../types/staffing.types';

interface CancelRequestDialogProps {
  open: boolean;
  request: StaffingRequest | null;
  onClose: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
  loading?: boolean;
  error?: string | null;
}

const CancelRequestDialog = ({
  open,
  request,
  onClose,
  onConfirm,
  loading = false,
  error
}: CancelRequestDialogProps): JSX.Element => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason('');
      setValidationError(null);
    }
  }, [open]);

  const partiallyFilled = Boolean(request && request.acceptedCount > 0);

  const handleConfirm = () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setValidationError('A cancellation reason is required.');
      return;
    }
    if (trimmed.length > 2000) {
      setValidationError('The reason must be at most 2000 characters.');
      return;
    }
    setValidationError(null);
    void onConfirm(trimmed);
  };

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>Cancel staffing request</DialogTitle>
      <DialogContent>
        {request ? (
          <Typography sx={{ mb: 2 }}>
            {request.requestedRole} — {request.projectName}
          </Typography>
        ) : null}
        {partiallyFilled && request ? (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {request.acceptedCount} of {request.numberOfResources} resources were already accepted. Their allocations
            are not changed by cancelling this request.
          </Alert>
        ) : null}
        {error ? (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        ) : null}
        <TextField
          label="Cancellation reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          fullWidth
          multiline
          minRows={3}
          autoFocus
          error={Boolean(validationError)}
          helperText={validationError ?? 'Cancelled requests are read-only and cannot be reopened.'}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Keep request
        </Button>
        <Button color="error" variant="contained" onClick={handleConfirm} disabled={loading}>
          {loading ? 'Cancelling…' : 'Cancel request'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CancelRequestDialog;
