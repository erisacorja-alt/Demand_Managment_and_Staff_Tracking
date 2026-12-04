import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import { Chip, Stack } from '@mui/material';
import { isRecommendedMatch } from './staffingRules';

interface MatchBadgeProps {
  matchPercentage: number;
  missingMandatory: boolean;
}

const MatchBadge = ({ matchPercentage, missingMandatory }: MatchBadgeProps): JSX.Element => {
  const recommended = isRecommendedMatch(matchPercentage, missingMandatory);

  return (
    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap alignItems="center">
      <Chip
        label={`${matchPercentage}% match`}
        size="small"
        color={recommended ? 'success' : matchPercentage >= 50 ? 'warning' : 'default'}
      />
      {recommended ? <Chip label="Recommended" size="small" color="success" variant="outlined" /> : null}
      {missingMandatory ? (
        <Chip
          icon={<WarningAmberOutlinedIcon />}
          label="Missing mandatory skill"
          size="small"
          color="error"
          variant="outlined"
        />
      ) : null}
    </Stack>
  );
};

export default MatchBadge;
