import { useMemo, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Stack,
  Tab,
  Tabs
} from '@mui/material';
import { DataTable, WorkforcePageHeader } from '../../../components';
import type { DataTableColumn } from '../../../components';
import { useBench } from '@features/workforce/benchApi';
import type { BenchEntry, BenchHorizon } from '../../../types/workforce-availability.types';

const HORIZON_TABS: { label: string; horizon: BenchHorizon }[] = [
  { label: 'Currently on bench', horizon: 0 },
  { label: 'Bench within 15 days', horizon: 15 },
  { label: 'Bench within 30 days', horizon: 30 }
];

function WorkforceBenchPage(): JSX.Element {
  const [tab, setTab] = useState(0);
  const horizon = HORIZON_TABS[tab]?.horizon ?? 0;
  const { data: benchEntries = [], isLoading } = useBench(horizon);

  const columns = useMemo<readonly DataTableColumn<BenchEntry>[]>(() => {
    const base: DataTableColumn<BenchEntry>[] = [
      { key: 'employeeName', label: 'Name' },
      { key: 'organizationUnit', label: 'Org unit', render: (row) => row.organizationUnit ?? '—' },
      { key: 'workforceType', label: 'Type' },
      {
        key: 'capacityPct',
        label: 'Capacity',
        render: (row) => `${row.capacityPct}%`
      },
      {
        key: 'allocatedPct',
        label: 'Allocated',
        render: (row) => `${row.allocatedPct}%`
      },
      {
        key: 'availablePct',
        label: 'Available',
        render: (row) => `${row.availablePct}%`
      },
      { key: 'lastProjectName', label: 'Last / ending project', render: (row) => row.lastProjectName ?? '—' },
      { key: 'lineManagerName', label: 'Line manager', render: (row) => row.lineManagerName ?? '—' }
    ];

    if (horizon === 0) {
      base.splice(6, 0, {
        key: 'daysOnBench',
        label: 'Days on bench',
        render: (row) => String(row.daysOnBench ?? 0)
      });
    } else {
      base.splice(6, 0, {
        key: 'daysUntilBench',
        label: 'Days until bench',
        render: (row) => (
          <Chip label={`${row.daysUntilBench ?? 0} days`} size="small" color="warning" />
        )
      });
    }

    return base;
  }, [horizon]);

  return (
    <Box>
      <WorkforcePageHeader
        title="Bench"
        description="Employees with zero active allocation (now) or heading to bench without a follow-on assignment."
      />

      <Tabs value={tab} onChange={(_, value) => setTab(value)} sx={{ mb: 2 }}>
        {HORIZON_TABS.map((item) => (
          <Tab key={item.horizon} label={item.label} />
        ))}
      </Tabs>

      <Card>
        <CardContent>
          <DataTable
            columns={columns}
            rows={benchEntries}
            loading={isLoading}
            emptyMessage={
              horizon === 0
                ? 'No employees are currently on bench.'
                : `No employees heading to bench within ${horizon} days.`
            }
          />
        </CardContent>
      </Card>
    </Box>
  );
}

export default WorkforceBenchPage;
