import {
  Box,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Stack,
  Typography
} from '@mui/material';
import { useAllocationHistory } from './allocationApi';

interface AllocationHistoryDialogProps {
  open: boolean;
  allocationId?: string;
  title?: string;
  onClose: () => void;
}

const formatSnapshot = (value?: string): string => {
  if (!value) {
    return '—';
  }
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
};

const AllocationHistoryDialog = ({
  open,
  allocationId,
  title = 'Allocation History',
  onClose
}: AllocationHistoryDialogProps): JSX.Element => {
  const { data: history = [], isLoading } = useAllocationHistory(open ? allocationId : undefined);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {isLoading ? (
          <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 120 }}>
            <CircularProgress size={28} />
          </Box>
        ) : history.length === 0 ? (
          <Typography color="text.secondary">No history entries yet.</Typography>
        ) : (
          <Stack spacing={2} sx={{ py: 1 }}>
            {history.map((entry) => (
              <Box key={entry.id} sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 2 }}>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                  <Typography variant="subtitle2">{entry.changedByName}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(entry.changedAt).toLocaleString()}
                  </Typography>
                  {entry.reason ? <Chip label="Override / reason" size="small" color="warning" /> : null}
                </Stack>
                {entry.reason ? (
                  <Typography variant="body2" sx={{ mb: 1 }}>
                    Reason: {entry.reason}
                  </Typography>
                ) : null}
                <Typography variant="caption" color="text.secondary" component="pre" sx={{ whiteSpace: 'pre-wrap' }}>
                  {formatSnapshot(entry.newValues)}
                </Typography>
              </Box>
            ))}
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AllocationHistoryDialog;
