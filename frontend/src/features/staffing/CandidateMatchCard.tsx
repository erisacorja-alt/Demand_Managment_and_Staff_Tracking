import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import { Box, Button, Card, CardActions, CardContent, Chip, Stack, Tooltip, Typography } from '@mui/material';
import { StaffingSeniorityMatch } from '../../types/enums';
import type { CandidateMatch } from '../../types/staffing.types';
import MatchBadge from './MatchBadge';
import SkillMatchChips from './SkillMatchChips';

interface CandidateMatchCardProps {
  match: CandidateMatch;
  canShortlist: boolean;
  shortlistDisabledReason?: string;
  shortlisting?: boolean;
  onShortlist: (match: CandidateMatch) => void;
}

const seniorityLabel = (match: CandidateMatch): string => {
  switch (match.seniorityMatch) {
    case StaffingSeniorityMatch.EXACT:
      return `Seniority matches${match.currentSeniority ? ` (${match.currentSeniority})` : ''}`;
    case StaffingSeniorityMatch.DIFFERENT:
      return `Seniority differs${match.currentSeniority ? ` (current: ${match.currentSeniority})` : ''}`;
    default:
      return 'Seniority unknown';
  }
};

const CandidateMatchCard = ({
  match,
  canShortlist,
  shortlistDisabledReason,
  shortlisting = false,
  onShortlist
}: CandidateMatchCardProps): JSX.Element => (
  <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
    <CardContent sx={{ flexGrow: 1 }}>
      <Stack spacing={1.5}>
        <Box>
          <Typography variant="h6" component="h3">
            {match.employeeName}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {match.employeeNumber}
            {match.jobTitle ? ` · ${match.jobTitle}` : ''}
            {match.organizationUnit ? ` · ${match.organizationUnit}` : ''}
          </Typography>
        </Box>

        <MatchBadge matchPercentage={match.matchPercentage} missingMandatory={match.missingMandatory} />
        <SkillMatchChips
          matchedSkills={match.matchedSkills}
          missingSkills={match.missingSkills}
          belowLevelSkills={match.belowLevelSkills}
        />

        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
          <Tooltip title={`Availability at start date: ${match.availabilityAtStartPct}%`}>
            <Chip
              size="small"
              variant="outlined"
              color={match.fitsRequestedAllocation ? 'success' : 'warning'}
              icon={match.fitsRequestedAllocation ? <CheckCircleOutlineIcon /> : <WarningAmberOutlinedIcon />}
              label={`Available ${match.availabilityPct}% (min over period)`}
            />
          </Tooltip>
          {!match.fitsRequestedAllocation ? (
            <Chip size="small" color="warning" label="Availability below requested allocation" />
          ) : null}
        </Stack>

        <Typography variant="body2" color="text.secondary">
          {seniorityLabel(match)}
        </Typography>
      </Stack>
    </CardContent>
    <CardActions sx={{ px: 2, pb: 2 }}>
      {match.alreadyShortlisted ? (
        <Button size="small" disabled aria-label={`${match.employeeName} already shortlisted`}>
          Shortlisted
        </Button>
      ) : (
        <Tooltip title={canShortlist ? '' : shortlistDisabledReason ?? ''}>
          <span>
            <Button
              size="small"
              variant="contained"
              disabled={!canShortlist || shortlisting}
              onClick={() => onShortlist(match)}
              aria-label={`Add ${match.employeeName} to shortlist`}
            >
              Add to shortlist
            </Button>
          </span>
        </Tooltip>
      )}
    </CardActions>
  </Card>
);

export default CandidateMatchCard;
