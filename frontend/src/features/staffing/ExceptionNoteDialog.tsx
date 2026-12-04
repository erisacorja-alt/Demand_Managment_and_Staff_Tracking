import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
  useMediaQuery,
  useTheme
} from '@mui/material';
import { EXCEPTION_NOTE_MIN_LENGTH } from './staffingRules';

interface ExceptionNoteDialogProps {
  open: boolean;
  employeeName: string;
  onClose: () => void;
  onConfirm: (note: string) => void | Promise<void>;
  loading?: boolean;
  error?: string | null;
}

const ExceptionNoteDialog = ({
  open,
  employeeName,
  onClose,
  onConfirm,
  loading = false,
  error
}: ExceptionNoteDialogProps): JSX.Element => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNote('');
      setValidationError(null);
    }
  }, [open]);

  const handleConfirm = () => {
    const trimmed = note.trim();
    if (trimmed.length < EXCEPTION_NOTE_MIN_LENGTH) {
      setValidationError(`Exception note is required (at least ${EXCEPTION_NOTE_MIN_LENGTH} characters).`);
      return;
    }
    setValidationError(null);
    void onConfirm(trimmed);
  };

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>Shortlist with exception</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          {employeeName} is not a recommended match (below 80% or missing a mandatory skill). Explain why this
          candidate should be shortlisted anyway.
        </DialogContentText>
        {error ? (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        ) : null}
        <TextField
          label="Exception note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          required
          fullWidth
          multiline
          minRows={3}
          autoFocus
          error={Boolean(validationError)}
          helperText={validationError ?? `Minimum ${EXCEPTION_NOTE_MIN_LENGTH} characters.`}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button variant="contained" onClick={handleConfirm} disabled={loading}>
          {loading ? 'Saving…' : 'Add to shortlist'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ExceptionNoteDialog;
