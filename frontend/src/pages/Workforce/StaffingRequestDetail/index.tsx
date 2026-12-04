import { useMemo, useState } from 'react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Link,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography
} from '@mui/material';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import AcceptCandidateDialog from '@features/staffing/AcceptCandidateDialog';
import CancelRequestDialog from '@features/staffing/CancelRequestDialog';
import CandidateOutcomeDialog from '@features/staffing/CandidateOutcomeDialog';
import FillProgress from '@features/staffing/FillProgress';
import MatchBadge from '@features/staffing/MatchBadge';
import {
  useCancelStaffingRequest,
  useSetCandidateOutcome,
  useStaffingCandidates,
  useStaffingHistory,
  useStaffingRequest
} from '@features/staffing/staffingApi';
import {
  canAcceptCandidate,
  formatEnumLabel,
  getApiErrorInfo,
  getLegalOutcomeTargets,
  isRequestActive
} from '@features/staffing/staffingRules';
import { useToast } from '../../../lib/ToastProvider';
import { DataTable, StatusChip } from '../../../components';
import type { DataTableColumn } from '../../../components';
import { StaffingCandidateOutcome, StaffingRequestStatus } from '../../../types/enums';
import type { StaffingCandidate, StaffingHistoryEntry } from '../../../types/staffing.types';

const formatTimestamp = (value: string | null): string => (value ? new Date(value).toLocaleString() : '—');

function StaffingRequestDetailPage(): JSX.Element {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [tab, setTab] = useState(0);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [outcomeTarget, setOutcomeTarget] = useState<StaffingCandidate | null>(null);
  const [outcomeError, setOutcomeError] = useState<string | null>(null);
  const [acceptTarget, setAcceptTarget] = useState<StaffingCandidate | null>(null);

  const { data: request, isLoading, isError } = useStaffingRequest(id);
  const { data: candidates = [], isLoading: candidatesLoading } = useStaffingCandidates(id);
  const { data: history = [], isLoading: historyLoading } = useStaffingHistory(id, tab === 2);
  const cancelRequest = useCancelStaffingRequest();
  const setOutcome = useSetCandidateOutcome();

  const active = request ? isRequestActive(request.status) : false;
  const canAcceptMore = active && (request?.remainingCount ?? 0) > 0;

  const candidateColumns = useMemo<readonly DataTableColumn<StaffingCandidate>[]>(
    () => [
      {
        key: 'employeeName',
        label: 'Employee',
        render: (row) => `${row.employeeName} (${row.employeeNumber})`
      },
      {
        key: 'matchPercentage',
        label: 'Match (at shortlist)',
        render: (row) => (
          <Stack spacing={0.5}>
            <MatchBadge matchPercentage={row.matchPercentage} missingMandatory={row.missingMandatory} />
            {row.exceptionNote ? (
              <Tooltip title={row.exceptionNote}>
                <Chip size="small" color="warning" label="Exception note" />
              </Tooltip>
            ) : null}
          </Stack>
        )
      },
      { key: 'availabilityPct', label: 'Availability', render: (row) => `${row.availabilityPct}%` },
      { key: 'outcome', label: 'Outcome', render: (row) => <StatusChip status={row.outcome} /> },
      {
        key: 'allocation',
        label: 'Allocation',
        render: (row) =>
          row.allocationId ? (
            <Link component={RouterLink} to={`/workforce/projects/${row.projectId}`} underline="hover">
              View allocation
            </Link>
          ) : (
            '—'
          )
      },
      {
        key: 'actions',
        label: 'Actions',
        render: (row) => (
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              disabled={!active || getLegalOutcomeTargets(row.outcome).length === 0}
              onClick={() => {
                setOutcomeError(null);
                setOutcomeTarget(row);
              }}
              aria-label={`Update outcome for ${row.employeeName}`}
            >
              Update outcome
            </Button>
            <Button
              size="small"
              variant="contained"
              disabled={!canAcceptMore || !canAcceptCandidate(row.outcome)}
              onClick={() => setAcceptTarget(row)}
              aria-label={`Accept ${row.employeeName}`}
            >
              Accept
            </Button>
          </Stack>
        )
      }
    ],
    [active, canAcceptMore]
  );

  const historyColumns: readonly DataTableColumn<StaffingHistoryEntry>[] = [
    { key: 'changedAt', label: 'When', render: (row) => formatTimestamp(row.changedAt) },
    { key: 'employeeName', label: 'Candidate' },
    {
      key: 'change',
      label: 'Change',
      render: (row) =>
        `${row.previousOutcome ? formatEnumLabel(row.previousOutcome) : 'Shortlisted'} → ${formatEnumLabel(row.newOutcome)}`
    },
    { key: 'changedByName', label: 'By' },
    { key: 'note', label: 'Note', render: (row) => row.note ?? '—' }
  ];

  if (isLoading) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isError || !request) {
    return (
      <Box>
        <Typography color="error">Staffing request not found.</Typography>
        <Button sx={{ mt: 2 }} onClick={() => navigate('/workforce/staffing')}>
          Back to Staffing
        </Button>
      </Box>
    );
  }

  const handleCancel = async (reason: string) => {
    setCancelError(null);
    try {
      await cancelRequest.mutateAsync({ id: request.id, payload: { reason } });
      setCancelOpen(false);
      showToast('Staffing request cancelled.', 'success');
    } catch (error) {
      setCancelError(getApiErrorInfo(error, 'Unable to cancel the request.').message);
    }
  };

  const handleOutcome = async (outcome: StaffingCandidateOutcome, note?: string) => {
    if (!outcomeTarget) {
      return;
    }
    setOutcomeError(null);
    try {
      await setOutcome.mutateAsync({
        requestId: request.id,
        candidateId: outcomeTarget.id,
        payload: { outcome, note }
      });
      setOutcomeTarget(null);
      showToast('Candidate outcome updated.', 'success');
    } catch (error) {
      setOutcomeError(getApiErrorInfo(error, 'Unable to update the outcome.').message);
    }
  };

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/workforce/staffing')} sx={{ mb: 2 }}>
        Back to Staffing
      </Button>

      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4">
            {request.requestedRole} @ {request.projectName}
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
            <Typography color="text.secondary">{request.projectCode}</Typography>
            <StatusChip status={request.status} />
          </Stack>
        </Box>
        <FillProgress accepted={request.acceptedCount} total={request.numberOfResources} />
      </Stack>

      {request.status === StaffingRequestStatus.CANCELLED ? (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Cancelled{request.cancelledAt ? ` on ${formatTimestamp(request.cancelledAt)}` : ''}
          {request.cancelReason ? ` — ${request.cancelReason}` : ''}. This request is read-only.
        </Alert>
      ) : null}
      {request.status === StaffingRequestStatus.FILLED ? (
        <Alert severity="success" sx={{ mb: 2 }}>
          All resources are accepted{request.filledAt ? ` (filled on ${formatTimestamp(request.filledAt)})` : ''}. This
          request is read-only.
        </Alert>
      ) : null}

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <Button
          variant="contained"
          disabled={!active}
          onClick={() => navigate(`/workforce/staffing/${request.id}/matches`)}
        >
          Find candidates
        </Button>
        <Tooltip title={request.status === StaffingRequestStatus.OPEN ? '' : 'Only OPEN requests can be edited.'}>
          <span>
            <Button
              variant="outlined"
              disabled={request.status !== StaffingRequestStatus.OPEN}
              onClick={() => navigate(`/workforce/staffing/${request.id}/edit`)}
            >
              Edit
            </Button>
          </span>
        </Tooltip>
        <Button
          variant="outlined"
          color="error"
          disabled={!active}
          onClick={() => {
            setCancelError(null);
            setCancelOpen(true);
          }}
        >
          Cancel request
        </Button>
      </Stack>

      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} sx={{ mb: 2 }}>
        <Tab label="Overview" />
        <Tab label="Shortlist & outcomes" />
        <Tab label="History" />
      </Tabs>

      {tab === 0 ? (
        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1}>
              <Typography>
                <strong>Project:</strong> {request.projectName} ({request.projectCode})
              </Typography>
              <Typography>
                <strong>Resources:</strong> {request.numberOfResources} at {request.allocationPct}% (
                {request.acceptedCount} accepted, {request.remainingCount} remaining)
              </Typography>
              <Typography>
                <strong>Dates:</strong> {request.startDate} → {request.endDate ?? 'open'}
              </Typography>
              <Typography>
                <strong>Seniority needed:</strong> {request.seniorityNeeded ?? '—'}
              </Typography>
              <Typography>
                <strong>Range code:</strong> {request.rangeCode ?? '—'}
              </Typography>
              <Typography>
                <strong>Fill state:</strong> {formatEnumLabel(request.fillState)}
              </Typography>
              <Typography>
                <strong>Notes:</strong> {request.notes ?? '—'}
              </Typography>
              <Typography variant="h6" component="h2" sx={{ pt: 1 }}>
                Required skills
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {request.skills.map((skill) => (
                  <Chip
                    key={skill.id}
                    label={`${skill.skillName} · L${skill.requiredLevel} · ${skill.mandatory ? 'Mandatory' : 'Preferred'}`}
                    color={skill.mandatory ? 'primary' : 'default'}
                    variant={skill.mandatory ? 'filled' : 'outlined'}
                  />
                ))}
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      ) : null}

      {tab === 1 ? (
        <Card variant="outlined">
          <CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h6" component="h2">
                Shortlist & outcomes
              </Typography>
              <Button disabled={!active} onClick={() => navigate(`/workforce/staffing/${request.id}/matches`)}>
                Find candidates
              </Button>
            </Stack>
            <DataTable
              columns={candidateColumns}
              rows={candidates}
              loading={candidatesLoading}
              emptyMessage="No candidates shortlisted yet."
            />
          </CardContent>
        </Card>
      ) : null}

      {tab === 2 ? (
        <Card variant="outlined">
          <CardContent>
            <DataTable
              columns={historyColumns}
              rows={history}
              loading={historyLoading}
              emptyMessage="No outcome changes recorded yet."
            />
          </CardContent>
        </Card>
      ) : null}

      <CancelRequestDialog
        open={cancelOpen}
        request={request}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancel}
        loading={cancelRequest.isPending}
        error={cancelError}
      />
      <CandidateOutcomeDialog
        open={Boolean(outcomeTarget)}
        candidate={outcomeTarget}
        onClose={() => setOutcomeTarget(null)}
        onConfirm={handleOutcome}
        loading={setOutcome.isPending}
        error={outcomeError}
      />
      <AcceptCandidateDialog
        open={Boolean(acceptTarget)}
        request={request}
        candidate={acceptTarget}
        onClose={() => setAcceptTarget(null)}
        onAccepted={() => {
          setAcceptTarget(null);
          showToast('Candidate accepted — allocation created.', 'success');
        }}
      />
    </Box>
  );
}

export default StaffingRequestDetailPage;
