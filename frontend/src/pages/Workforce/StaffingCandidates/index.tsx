import { useEffect, useMemo, useState } from 'react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  FormControlLabel,
  Grid,
  Pagination,
  Paper,
  Skeleton,
  Stack,
  Switch,
  TextField,
  Typography
} from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import CandidateMatchCard from '@features/staffing/CandidateMatchCard';
import ExceptionNoteDialog from '@features/staffing/ExceptionNoteDialog';
import FillProgress from '@features/staffing/FillProgress';
import {
  readPageMeta,
  useAddStaffingCandidate,
  useStaffingMatches,
  useStaffingRequest
} from '@features/staffing/staffingApi';
import { formatEnumLabel, getApiErrorInfo, isRecommendedMatch, isRequestActive } from '@features/staffing/staffingRules';
import { useToast } from '../../../lib/ToastProvider';
import { StatusChip } from '../../../components';
import type { CandidateMatch } from '../../../types/staffing.types';

const PAGE_SIZE = 12;

function StaffingCandidatesPage(): JSX.Element {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [minMatchInput, setMinMatchInput] = useState('');
  const [onlyFits, setOnlyFits] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [exceptionTarget, setExceptionTarget] = useState<CandidateMatch | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const minMatchPct = minMatchInput === '' ? undefined : Math.min(100, Math.max(0, Number(minMatchInput) || 0));

  const filters = useMemo(
    () => ({
      minMatchPct,
      onlyFitsAllocation: onlyFits || undefined,
      search: search || undefined,
      page,
      size: PAGE_SIZE
    }),
    [minMatchPct, onlyFits, page, search]
  );

  const { data: request, isLoading: requestLoading, isError: requestError } = useStaffingRequest(id);
  const {
    data: matchesPage,
    isLoading: matchesLoading,
    isError: matchesError,
    refetch
  } = useStaffingMatches(id, filters);
  const addCandidate = useAddStaffingCandidate();
  const matches = matchesPage?.content ?? [];
  const meta = readPageMeta(matchesPage, PAGE_SIZE);

  if (requestLoading) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (requestError || !request) {
    return (
      <Box>
        <Typography color="error">Staffing request not found.</Typography>
        <Button sx={{ mt: 2 }} onClick={() => navigate('/workforce/staffing')}>
          Back to Staffing
        </Button>
      </Box>
    );
  }

  const active = isRequestActive(request.status);

  const shortlist = async (match: CandidateMatch, exceptionNote?: string) => {
    setActionError(null);
    try {
      await addCandidate.mutateAsync({
        requestId: request.id,
        payload: { employeeId: match.employeeId, exceptionNote }
      });
      setExceptionTarget(null);
      showToast(`${match.employeeName} added to the shortlist.`, 'success');
    } catch (error) {
      setActionError(getApiErrorInfo(error, 'Unable to add the candidate to the shortlist.').message);
    }
  };

  const handleShortlistClick = (match: CandidateMatch) => {
    if (isRecommendedMatch(match.matchPercentage, match.missingMandatory)) {
      void shortlist(match);
    } else {
      setActionError(null);
      setExceptionTarget(match);
    }
  };

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate(`/workforce/staffing/${request.id}`)} sx={{ mb: 2 }}>
        Back to request
      </Button>
      <Typography variant="h4" gutterBottom>
        Find candidates
      </Typography>

      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2}>
            <Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="h6" component="h2">
                  {request.requestedRole} @ {request.projectName}
                </Typography>
                <StatusChip status={request.status} />
              </Stack>
              <Typography color="text.secondary">
                {request.startDate} → {request.endDate ?? 'open'} · {request.allocationPct}% allocation
                {request.seniorityNeeded ? ` · Seniority: ${request.seniorityNeeded}` : ''} ·{' '}
                {request.remainingCount} of {request.numberOfResources} slots remaining
              </Typography>
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                {request.skills.map((skill) => (
                  <Chip
                    key={skill.id}
                    size="small"
                    variant={skill.mandatory ? 'filled' : 'outlined'}
                    color={skill.mandatory ? 'primary' : 'default'}
                    label={`${skill.skillName} L${skill.requiredLevel}${skill.mandatory ? ' (mandatory)' : ''}`}
                  />
                ))}
              </Stack>
            </Box>
            <FillProgress accepted={request.acceptedCount} total={request.numberOfResources} />
          </Stack>
        </CardContent>
      </Card>

      {!active ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          This request is {formatEnumLabel(request.status)}. Candidates can be viewed but not added to the shortlist.
        </Alert>
      ) : null}
      {actionError && !exceptionTarget ? (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      ) : null}
      <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
        Availability is based on allocations and contract FTE only. Planned leave is not considered.
      </Alert>

      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
          <TextField
            label="Search candidates"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Name or employee number"
            sx={{ flex: 1 }}
          />
          <TextField
            label="Min match %"
            type="number"
            inputProps={{ min: 0, max: 100 }}
            value={minMatchInput}
            onChange={(event) => {
              setMinMatchInput(event.target.value);
              setPage(0);
            }}
            sx={{ width: { xs: '100%', md: 160 } }}
          />
          <FormControlLabel
            control={
              <Switch
                checked={onlyFits}
                onChange={(event) => {
                  setOnlyFits(event.target.checked);
                  setPage(0);
                }}
              />
            }
            label="Only fits requested allocation"
          />
        </Stack>
      </Paper>

      {matchesError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void refetch()}>
              Retry
            </Button>
          }
        >
          Unable to load candidate matches.
        </Alert>
      ) : matchesLoading ? (
        <Grid container spacing={2} aria-label="Loading candidates">
          {Array.from({ length: 6 }).map((_, index) => (
            <Grid item xs={12} md={6} lg={4} key={index}>
              <Skeleton variant="rounded" height={260} />
            </Grid>
          ))}
        </Grid>
      ) : matches.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography color="text.secondary">No eligible candidates match these filters.</Typography>
        </Paper>
      ) : (
        <>
          <Grid container spacing={2}>
            {matches.map((match) => (
              <Grid item xs={12} md={6} lg={4} key={match.employeeId}>
                <CandidateMatchCard
                  match={match}
                  canShortlist={active}
                  shortlistDisabledReason={`Request is ${formatEnumLabel(request.status)}.`}
                  shortlisting={addCandidate.isPending}
                  onShortlist={handleShortlistClick}
                />
              </Grid>
            ))}
          </Grid>
          {meta.totalPages > 1 ? (
            <Stack alignItems="center" sx={{ mt: 3 }}>
              <Pagination
                count={meta.totalPages}
                page={meta.number + 1}
                onChange={(_, value) => setPage(value - 1)}
                aria-label="Candidate pages"
              />
            </Stack>
          ) : null}
        </>
      )}

      <ExceptionNoteDialog
        open={Boolean(exceptionTarget)}
        employeeName={exceptionTarget?.employeeName ?? ''}
        onClose={() => setExceptionTarget(null)}
        onConfirm={(note) => (exceptionTarget ? shortlist(exceptionTarget, note) : undefined)}
        loading={addCandidate.isPending}
        error={exceptionTarget ? actionError : null}
      />
    </Box>
  );
}

export default StaffingCandidatesPage;
