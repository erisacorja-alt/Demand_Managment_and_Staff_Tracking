import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import useAuthStore from '@store/authStore';
import {
  useApproveWorkflow,
  useRejectWorkflow,
  useWorkflows
} from '@features/workforce/governanceApi';
import { UserRole } from '../../../types/enums';
import type { Workflow, WorkflowDecision } from '../../../types/workforce-governance.types';
import { WorkforcePageHeader } from '../../../components';

const formatLabel = (value: string): string =>
  value
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');

function WorkforceWorkflowsPage(): JSX.Element {
  const user = useAuthStore((state) => state.user);
  const { data: workflows = [], isLoading } = useWorkflows();
  const approveWorkflow = useApproveWorkflow();
  const rejectWorkflow = useRejectWorkflow();

  const [selected, setSelected] = useState<Workflow | null>(null);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canHrbpAct = user?.role === UserRole.HR_BUSINESS_PARTNER || user?.role === UserRole.ADMIN;
  const canPmoAct = user?.role === UserRole.PMO || user?.role === UserRole.ADMIN;

  const inbox = useMemo(() => {
    if (user?.role === UserRole.HR_BUSINESS_PARTNER) {
      return workflows.filter((workflow) => workflow.status === 'HRBP_REVIEW');
    }
    if (user?.role === UserRole.PMO || user?.role === UserRole.ADMIN) {
      return workflows.filter((workflow) => workflow.status === 'PMO_REVIEW');
    }
    if (user?.role === UserRole.LINE_MANAGER) {
      return workflows;
    }
    return workflows;
  }, [user?.role, workflows]);

  const handleDecision = async (decision: WorkflowDecision, approving: boolean) => {
    if (!selected) {
      return;
    }
    if (!approving && !comment.trim()) {
      setError('Comment is required when rejecting.');
      return;
    }
    try {
      setError(null);
      const payload = { decision, comment: comment.trim() || undefined };
      if (approving) {
        await approveWorkflow.mutateAsync({ id: selected.id, payload });
      } else {
        await rejectWorkflow.mutateAsync({ id: selected.id, payload });
      }
      setSelected(null);
      setComment('');
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : 'Unable to process workflow.');
    }
  };

  const showApprove =
    selected &&
    ((selected.status === 'HRBP_REVIEW' && canHrbpAct && selected.type !== 'END_DATE_CHANGE') ||
      (selected.status === 'HRBP_REVIEW' && canHrbpAct && selected.type === 'END_DATE_CHANGE') ||
      (selected.status === 'PMO_REVIEW' && canPmoAct));

  const approveDecision: WorkflowDecision =
    selected?.type === 'END_DATE_CHANGE' && selected.status === 'HRBP_REVIEW' ? 'ACKNOWLEDGE' : 'APPROVE';

  return (
    <Box>
      <WorkforcePageHeader
        title="Workflows"
        description="LM → HR BP → PMO approval chain for allocation changes and releases."
      />

      <Card>
        <CardContent>
          {isLoading ? (
            <Typography>Loading workflows…</Typography>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Type</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Priority</TableCell>
                  <TableCell>Submitted by</TableCell>
                  <TableCell>Submitted at</TableCell>
                  <TableCell>SLA</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {inbox.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7}>No workflows in your inbox.</TableCell>
                  </TableRow>
                ) : (
                  inbox.map((workflow) => (
                    <TableRow
                      key={workflow.id}
                      sx={{ bgcolor: workflow.slaBreached ? 'error.light' : undefined }}
                    >
                      <TableCell>{formatLabel(workflow.type)}</TableCell>
                      <TableCell>
                        <Chip label={formatLabel(workflow.status)} size="small" />
                      </TableCell>
                      <TableCell>{workflow.priority}</TableCell>
                      <TableCell>{workflow.submittedByName}</TableCell>
                      <TableCell>{new Date(workflow.submittedAt).toLocaleString()}</TableCell>
                      <TableCell>{workflow.slaBreached ? 'Breached' : 'OK'}</TableCell>
                      <TableCell>
                        <Button size="small" onClick={() => setSelected(workflow)}>
                          Review
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="sm">
        <DialogTitle>Workflow Review</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            {selected ? (
              <>
                <Typography>
                  <strong>Type:</strong> {formatLabel(selected.type)}
                </Typography>
                <Typography>
                  <strong>Status:</strong> {formatLabel(selected.status)}
                </Typography>
                <Typography component="pre" sx={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>
                  {JSON.stringify(JSON.parse(selected.payload), null, 2)}
                </Typography>
                <TextField
                  label="Comment"
                  multiline
                  minRows={2}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  fullWidth
                />
              </>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelected(null)}>Close</Button>
          {showApprove ? (
            <Button onClick={() => handleDecision(approveDecision, true)} disabled={approveWorkflow.isPending}>
              Approve
            </Button>
          ) : null}
          {showApprove ? (
            <Button color="warning" onClick={() => handleDecision('REJECT', false)} disabled={rejectWorkflow.isPending}>
              Reject
            </Button>
          ) : null}
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default WorkforceWorkflowsPage;
