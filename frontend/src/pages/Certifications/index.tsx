import MilitaryTechOutlinedIcon from '@mui/icons-material/MilitaryTechOutlined';
import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import { engColors } from '../../theme/theme';

const CertificationsPage = (): JSX.Element => (
  <Stack spacing={3}>
    <Box>
      <Typography variant="h4" fontWeight={700}>Certifications</Typography>
      <Typography color="text.secondary">Track and manage employee certifications.</Typography>
    </Box>
    <Card>
      <CardContent sx={{ py: 8, textAlign: 'center' }}>
        <MilitaryTechOutlinedIcon sx={{ fontSize: 56, color: engColors.red, mb: 2, opacity: 0.5 }} />
        <Typography variant="h6" color="text.secondary" fontWeight={600}>
          Coming Soon
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Certification management will be available in a future release.
        </Typography>
      </CardContent>
    </Card>
  </Stack>
);

export default CertificationsPage;
