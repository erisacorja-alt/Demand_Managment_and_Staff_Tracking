import { Alert, Box, Button, Card, CardContent, CircularProgress, Grid, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useStaffingSummary } from '@features/staffing/staffingApi';
import { WorkforcePageHeader } from '../../../components/WorkforcePageHeader';

interface SummaryCardProps {
  title: string;
  value: number;
  description: string;
  onClick: () => void;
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
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {description}
        </Typography>
        <Button size="small" onClick={onClick} aria-label={`View ${title}`}>
          View
        </Button>
      </CardContent>
    </Card>
  );
}

const toIsoDate = (date: Date): string => date.toISOString().slice(0, 10);

function StaffingDashboardPage(): JSX.Element {
  const navigate = useNavigate();
  const { data: summary, isLoading, isError, refetch } = useStaffingSummary();

  if (isLoading) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
        <CircularProgress />
      </Box>
    );
  }

  const today = new Date();
  const in30Days = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);

  const cards: SummaryCardProps[] = [
    {
      title: 'Open',
      value: summary?.openCount ?? 0,
      description: 'Requests waiting for a first shortlist.',
      onClick: () => navigate('/workforce/staffing?status=OPEN')
    },
    {
      title: 'In progress',
      value: summary?.inProgressCount ?? 0,
      description: 'Requests with candidates being evaluated.',
      onClick: () => navigate('/workforce/staffing?status=IN_PROGRESS')
    },
    {
      title: 'Partially filled',
      value: summary?.partiallyFilledCount ?? 0,
      description: 'Some, but not all, resources accepted.',
      onClick: () => navigate('/workforce/staffing?fillState=PARTIAL')
    },
    {
      title: 'Filled',
      value: summary?.filledCount ?? 0,
      description: 'Requests fully staffed.',
      onClick: () => navigate('/workforce/staffing?status=FILLED')
    },
    {
      title: 'Cancelled',
      value: summary?.cancelledCount ?? 0,
      description: 'Requests cancelled before being filled.',
      onClick: () => navigate('/workforce/staffing?status=CANCELLED')
    },
    {
      title: 'Open headcount gap',
      value: summary?.openHeadcountGap ?? 0,
      description: 'Resources still to staff on open and in-progress requests.',
      onClick: () => navigate('/workforce/staffing')
    },
    {
      title: 'Starting within 30 days & unstaffed',
      value: summary?.startingSoonUnstaffedCount ?? 0,
      description: 'Requests starting soon with no accepted candidate yet.',
      onClick: () =>
        navigate(
          `/workforce/staffing?fillState=NOT_STARTED&startFrom=${toIsoDate(today)}&startTo=${toIsoDate(in30Days)}`
        )
    }
  ];

  return (
    <Box>
      <WorkforcePageHeader
        title="Staffing Dashboard"
        description="Demand and staffing progress at a glance."
        breadcrumbs={[
          { label: 'Workforce', to: '/workforce/dashboard' },
          { label: 'Staffing', to: '/workforce/staffing' },
          { label: 'Dashboard' }
        ]}
        actions={
          <Button variant="contained" onClick={() => navigate('/workforce/staffing/new')}>
            New request
          </Button>
        }
      />

      {isError ? (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => void refetch()}>
              Retry
            </Button>
          }
        >
          Unable to load the staffing summary.
        </Alert>
      ) : null}

      <Grid container spacing={2}>
        {cards.map((card) => (
          <Grid item xs={12} md={4} key={card.title}>
            <SummaryCard {...card} />
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}

export default StaffingDashboardPage;
