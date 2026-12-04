import { Box, Button, Card, CardContent, CircularProgress, Grid, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { WorkforcePageHeader } from '../../../components/WorkforcePageHeader';
import { useWorkforceSummary } from '@features/workforce/benchApi';

interface SummaryCardProps {
  title: string;
  value: number;
  description: string;
  onClick?: () => void;
}

function SummaryCard({ title, value, description, onClick }: SummaryCardProps): JSX.Element {
  return (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="overline" color="text.secondary">
          {title}
        </Typography>
        <Typography variant="h3" sx={{ my: 1 }}>
          {value}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: onClick ? 2 : 0 }}>
          {description}
        </Typography>
        {onClick ? <Button size="small" onClick={onClick}>View</Button> : null}
      </CardContent>
    </Card>
  );
}

function WorkforceDashboardPage(): JSX.Element {
  const navigate = useNavigate();
  const { data: summary, isLoading } = useWorkforceSummary();

  if (isLoading) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <WorkforcePageHeader
        title="Workforce Dashboard"
        description="Bench and ending-soon overview for PMO planning."
      />

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} md={4}>
          <SummaryCard
            title="On bench now"
            value={summary?.benchNowCount ?? 0}
            description="Active employees with zero allocation today."
            onClick={() => navigate('/workforce/bench')}
          />
        </Grid>
        <Grid item xs={12} md={4}>
          <SummaryCard
            title="Bench within 15 days"
            value={summary?.benchWithin15Count ?? 0}
            description="Assignments ending soon with no follow-on within 7 days."
            onClick={() => navigate('/workforce/bench')}
          />
        </Grid>
        <Grid item xs={12} md={4}>
          <SummaryCard
            title="Bench within 30 days"
            value={summary?.benchWithin30Count ?? 0}
            description="Longer horizon pipeline risk for resource planning."
            onClick={() => navigate('/workforce/bench')}
          />
        </Grid>
      </Grid>

      <Card variant="outlined">
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <Button variant="contained" onClick={() => navigate('/workforce/bench')}>
              Open Bench
            </Button>
            <Button variant="outlined" onClick={() => navigate('/workforce/availability')}>
              Search Availability
            </Button>
            <Button variant="outlined" onClick={() => navigate('/workforce/projects')}>
              Projects
            </Button>
            <Button variant="outlined" onClick={() => navigate('/workforce/staffing/dashboard')}>
              Staffing Dashboard
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}

export default WorkforceDashboardPage;
