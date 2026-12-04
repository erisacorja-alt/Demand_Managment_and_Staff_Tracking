import { useState } from 'react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  CircularProgress,
  Stack,
  Typography
} from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { DataTable, SkillLevelBadge, StatusChip } from '../../components';
import type { DataTableColumn } from '../../components';
import { CommentField, LevelSelect } from '../../components/FormFields';
import {
  useApproveItem,
  useNeedsClarification,
  useRejectItem,
  useValidationRequest
} from '@features/validation/validationApi';
import { useToast } from '../../lib/ToastProvider';
import { ValidationRequestStatus } from '../../types/enums';
import type { ValidationRequestItem } from '../../types/validation.types';

type ActionType = 'approve' | 'reject' | 'clarify';

interface ActionState {
  itemId: string;
  type: ActionType;
  level: number | '';
  comment: string;
  errors: {
    level?: string;
    comment?: string;
  };
}

const createActionState = (itemId: string, type: ActionType): ActionState => ({
  itemId,
  type,
  level: '',
  comment: '',
  errors: {}
});

const ValidationRequestDetailPage = (): JSX.Element => {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { data: request, isLoading, error } = useValidationRequest(id);
  const approveItem = useApproveItem(id);
  const rejectItem = useRejectItem(id);
  const clarifyItem = useNeedsClarification(id);

  const [action, setAction] = useState<ActionState | null>(null);

  const closeAction = () => setAction(null);

  const handleSubmitAction = async () => {
    if (!action) {
      return;
    }

    const nextErrors: ActionState['errors'] = {};

    if (action.type === 'approve' && action.level === '') {
      nextErrors.level = 'Validated level is required';
    }

    if ((action.type === 'reject' || action.type === 'clarify') && !action.comment.trim()) {
      nextErrors.comment = 'Comment is required';
    }

    if (Object.keys(nextErrors).length > 0) {
      setAction((current) => (current ? { ...current, errors: nextErrors } : null));
      return;
    }

    try {
      if (action.type === 'approve') {
        await approveItem.mutateAsync({
          itemId: action.itemId,
          payload: {
            managerValidatedLevel: action.level as number,
            managerComment: action.comment.trim() || undefined
          }
        });
        showToast('Skill approved');
      } else if (action.type === 'reject') {
        await rejectItem.mutateAsync({ itemId: action.itemId, payload: { managerComment: action.comment.trim() } });
        showToast('Skill rejected');
      } else {
        await clarifyItem.mutateAsync({ itemId: action.itemId, payload: { managerComment: action.comment.trim() } });
        showToast('Clarification requested');
      }
      closeAction();
    } catch {
      const message =
        action.type === 'approve'
          ? 'Failed to approve skill'
          : action.type === 'reject'
            ? 'Failed to reject skill'
            : 'Failed to request clarification';
      showToast(message, 'error');
    }
  };

  const columns: DataTableColumn<ValidationRequestItem>[] = [
    { key: 'skillName', label: 'Skill Name' },
    { key: 'categoryName', label: 'Category' },
    {
      key: 'selfAssessedLevel',
      label: 'Self-Assessed Level',
      render: (row) => <SkillLevelBadge level={row.selfAssessedLevel} />
    },
    {
      key: 'managerValidatedLevel',
      label: 'Validated Level',
      render: (row) => (row.managerValidatedLevel ? <SkillLevelBadge level={row.managerValidatedLevel} /> : '—')
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusChip status={row.status} />
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) =>
        row.status === ValidationRequestStatus.SUBMITTED ? (
          <Stack direction="row" spacing={1}>
            <Button size="small" color="success" variant="outlined" onClick={() => setAction(createActionState(row.id, 'approve'))}>
              Approve
            </Button>
            <Button size="small" color="error" variant="outlined" onClick={() => setAction(createActionState(row.id, 'reject'))}>
              Reject
            </Button>
            <Button size="small" color="warning" variant="outlined" onClick={() => setAction(createActionState(row.id, 'clarify'))}>
              Clarify
            </Button>
          </Stack>
        ) : null
    }
  ];

  if (isLoading) {
    return (
      <Box sx={{ minHeight: 240, display: 'grid', placeItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Stack spacing={2}>
        <Button startIcon={<ArrowBackIcon />} variant="text" onClick={() => navigate('/validation-requests')} sx={{ alignSelf: 'flex-start' }}>
          Back
        </Button>
        <Typography color="error">{error instanceof Error ? error.message : 'Unable to load validation request.'}</Typography>
      </Stack>
    );
  }

  if (!request) {
    return (
      <Box p={3}>
        <Typography>Request not found.</Typography>
      </Box>
    );
  }

  const isSubmittingAction = approveItem.isPending || rejectItem.isPending || clarifyItem.isPending;

  return (
    <Stack spacing={3}>
      <Button startIcon={<ArrowBackIcon />} variant="text" onClick={() => navigate('/validation-requests')} sx={{ alignSelf: 'flex-start' }}>
        Back
      </Button>

      <Box>
        <Stack direction="row" spacing={2} alignItems="center" mb={1}>
          <Typography variant="h4">{request.employeeName}</Typography>
          <StatusChip status={request.status} />
        </Stack>
        <Stack direction="row" spacing={2} alignItems="center">
          <Typography color="text.secondary">Submitted: {new Date(request.submittedAt).toLocaleDateString()}</Typography>
          <Button
            size="small"
            variant="text"
            onClick={() => navigate(`/employees/${request.employeeId}`)}
          >
            View Employee Profile
          </Button>
        </Stack>
      </Box>

      <DataTable<ValidationRequestItem>
        columns={columns}
        rows={request.items}
        emptyMessage="No items in this request."
      />

      <Dialog open={Boolean(action)} onClose={closeAction} maxWidth="sm" fullWidth>
        <DialogTitle>
          {action?.type === 'approve' ? 'Approve Skill' : action?.type === 'reject' ? 'Reject Skill' : 'Request Clarification'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {action?.type === 'approve' ? (
              <LevelSelect
                value={action.level}
                onChange={(value) => setAction((current) => (current ? { ...current, level: value, errors: { ...current.errors, level: undefined } } : null))}
                label="Validated Level"
                required
                error={Boolean(action.errors.level)}
                helperText={action.errors.level}
              />
            ) : null}
            <CommentField
              value={action?.comment ?? ''}
              onChange={(value) =>
                setAction((current) => (current ? { ...current, comment: value, errors: { ...current.errors, comment: undefined } } : null))
              }
              label={action?.type === 'approve' ? 'Comment (optional)' : 'Comment (required)'}
              required={action?.type !== 'approve'}
              error={Boolean(action?.errors.comment)}
              helperText={action?.errors.comment}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeAction} disabled={isSubmittingAction}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color={action?.type === 'approve' ? 'success' : action?.type === 'reject' ? 'error' : 'warning'}
            onClick={handleSubmitAction}
            disabled={isSubmittingAction}
          >
            {action?.type === 'approve' ? 'Approve' : action?.type === 'reject' ? 'Reject' : 'Request Clarification'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
};

export default ValidationRequestDetailPage;
