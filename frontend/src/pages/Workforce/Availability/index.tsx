import { useMemo, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Grid,
  Slider,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import { DataTable, WorkforcePageHeader } from '../../../components';
import type { DataTableColumn } from '../../../components';
import { useAvailability } from '@features/workforce/benchApi';
import type { AvailabilityEntry } from '../../../types/workforce-availability.types';

function WorkforceAvailabilityPage(): JSX.Element {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [orgUnit, setOrgUnit] = useState('');
  const [minAvailablePct, setMinAvailablePct] = useState(1);

  const filters = useMemo(
    () => ({
      date,
      orgUnit: orgUnit.trim() || undefined,
      minAvailablePct
    }),
    [date, minAvailablePct, orgUnit]
  );

  const { data: availability = [], isLoading } = useAvailability(filters);

  const columns = useMemo<readonly DataTableColumn<AvailabilityEntry>[]>(
    () => [
      { key: 'employeeName', label: 'Name' },
      { key: 'organizationUnit', label: 'Org unit', render: (row) => row.organizationUnit ?? '—' },
      { key: 'workforceType', label: 'Type' },
      { key: 'capacityPct', label: 'Capacity', render: (row) => `${row.capacityPct}%` },
      { key: 'allocatedPct', label: 'Allocated', render: (row) => `${row.allocatedPct}%` },
      {
        key: 'availablePct',
        label: 'Available',
        render: (row) => (
          <Chip
            label={`${row.availablePct}%`}
            size="small"
            color={row.onBench ? 'error' : row.allocatedPct > 0 ? 'warning' : 'success'}
          />
        )
      }
    ],
    []
  );

  return (
    <Box>
      <WorkforcePageHeader
        title="Availability"
        description="Search partially-available resources. Bench-eligible employees with zero allocation appear in red; partial availability in amber."
      />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2}>
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                label="As-of date"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                label="Organization unit"
                value={orgUnit}
                onChange={(event) => setOrgUnit(event.target.value)}
              />
            </Grid>
            <Grid item xs={12} md={4}>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Min available %: {minAvailablePct}%
              </Typography>
              <Slider
                value={minAvailablePct}
                min={0}
                max={100}
                step={5}
                valueLabelDisplay="auto"
                onChange={(_, value) => setMinAvailablePct(value as number)}
              />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
            <Chip label="Bench (0% allocated)" size="small" color="error" variant="outlined" />
            <Chip label="Partial availability" size="small" color="warning" variant="outlined" />
            <Chip label="Fully available" size="small" color="success" variant="outlined" />
          </Stack>
          <DataTable
            columns={columns}
            rows={availability}
            loading={isLoading}
            emptyMessage="No employees match the availability filters."
          />
        </CardContent>
      </Card>
    </Box>
  );
}

export default WorkforceAvailabilityPage;
