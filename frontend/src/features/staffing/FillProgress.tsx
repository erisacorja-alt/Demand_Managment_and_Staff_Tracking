import { Box, LinearProgress, Stack, Typography } from '@mui/material';

interface FillProgressProps {
  accepted: number;
  total: number;
  compact?: boolean;
}

const FillProgress = ({ accepted, total, compact = false }: FillProgressProps): JSX.Element => {
  const percent = total > 0 ? Math.min(100, Math.round((accepted / total) * 100)) : 0;

  return (
    <Stack spacing={0.5} sx={{ minWidth: compact ? 90 : 160 }}>
      <Typography variant={compact ? 'body2' : 'subtitle2'}>
        {accepted}/{total} filled
      </Typography>
      <Box>
        <LinearProgress
          variant="determinate"
          value={percent}
          aria-label={`Filled ${accepted} of ${total} resources`}
          color={accepted >= total && total > 0 ? 'success' : 'primary'}
        />
      </Box>
    </Stack>
  );
};

export default FillProgress;
