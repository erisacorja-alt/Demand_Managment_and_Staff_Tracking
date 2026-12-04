import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import InventoryOutlinedIcon from '@mui/icons-material/InventoryOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import { Box, Card, CardContent, Grid, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '@store/authStore';
import { engColors, portfolioColors } from '../../theme/theme';

interface StatCardProps {
  label: string;
  description: string;
  icon: React.ReactNode;
  accentColor: string;
  route?: string;
}

function StatCard({ label, description, icon, accentColor, route }: StatCardProps): JSX.Element {
  const navigate = useNavigate();

  return (
    <Card
      onClick={route ? () => navigate(route) : undefined}
      sx={{
        cursor: route ? 'pointer' : 'default',
        transition: 'box-shadow 0.2s, transform 0.2s',
        '&:hover': route ? { boxShadow: '0 4px 20px rgba(0,0,0,0.1)', transform: 'translateY(-2px)' } : {}
      }}
    >
      <CardContent sx={{ p: 3 }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between">
          <Box>
            <Typography
              variant="subtitle2"
              sx={{ color: 'text.secondary', mb: 0.5, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: '0.72rem' }}
            >
              {label}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 160 }}>
              {description}
            </Typography>
          </Box>
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 2,
              bgcolor: `${accentColor}18`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: accentColor,
              flexShrink: 0
            }}
          >
            {icon}
          </Box>
        </Stack>
      </CardContent>
      <Box sx={{ height: 4, bgcolor: accentColor, borderRadius: '0 0 12px 12px' }} />
    </Card>
  );
}

const DashboardPage = (): JSX.Element => {
  const user = useAuthStore((state) => state.user);

  const cards: StatCardProps[] = [
    {
      label: 'My Skills',
      description: 'View and manage your self-assessed competencies',
      icon: <TuneOutlinedIcon />,
      accentColor: engColors.red,
      route: '/my-skills'
    },
    {
      label: 'Skill Catalog',
      description: 'Browse all available skills in the organization',
      icon: <InventoryOutlinedIcon />,
      accentColor: portfolioColors.smartGovernment,
      route: '/skills'
    },
    {
      label: 'Employees',
      description: 'Browse and manage employee records',
      icon: <GroupsOutlinedIcon />,
      accentColor: portfolioColors.eHealth,
      route: '/employees'
    },
    {
      label: 'Validation Requests',
      description: 'Review submitted skill validations',
      icon: <FactCheckOutlinedIcon />,
      accentColor: portfolioColors.augmentedCities,
      route: '/validation-requests'
    }
  ];

  return (
    <Stack spacing={3}>
      {/* Welcome header */}
      <Card sx={{ background: `linear-gradient(135deg, ${engColors.blue} 0%, #00457A 100%)`, color: '#fff', border: 'none' }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack direction="row" alignItems="center" spacing={2}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: 2,
                bgcolor: 'rgba(255,255,255,0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <DashboardOutlinedIcon sx={{ color: '#fff' }} />
            </Box>
            <Box>
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 700, mb: 0.25 }}>
                Welcome back{user?.username ? `, ${user.username}` : ''}
              </Typography>
              <Typography sx={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.9rem' }}>
                Skill Matrix &amp; Competency Management Platform
              </Typography>
            </Box>
          </Stack>
        </CardContent>
      </Card>

      {/* Quick access cards */}
      <Box>
        <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2, textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '0.72rem' }}>
          Quick Access
        </Typography>
        <Grid container spacing={2}>
          {cards.map((card) => (
            <Grid item xs={12} sm={6} lg={3} key={card.label}>
              <StatCard {...card} />
            </Grid>
          ))}
        </Grid>
      </Box>
    </Stack>
  );
};

export default DashboardPage;
