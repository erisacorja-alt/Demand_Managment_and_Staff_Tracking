import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  Tab,
  Tabs,
  Typography
} from '@mui/material';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AllocationCreateDialog from '@features/allocation/AllocationCreateDialog';
import AllocationEndDialog from '@features/allocation/AllocationEndDialog';
import AllocationHistoryDialog from '@features/allocation/AllocationHistoryDialog';
import EngagementSkillsDialog from '@features/allocation/EngagementSkillsDialog';
import { useProjectAllocations } from '@features/allocation/allocationApi';
import { useProject } from '@features/workforce/workforceApi';
import useAuthStore from '@store/authStore';
import { DataTable, StatusChip } from '../../../components';
import type { DataTableColumn } from '../../../components';
import { UserRole } from '../../../types/enums';
import type { Allocation } from '../../../types/allocation.types';

function WorkforceProjectDetailPage(): JSX.Element {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState(0);
  const user = useAuthStore((state) => state.user);
  const canWriteAllocation =
    user?.role === UserRole.ADMIN ||
    user?.role === UserRole.PMO ||
    user?.role === UserRole.LINE_MANAGER ||
    user?.role === UserRole.HR_BUSINESS_PARTNER;

  const [createOpen, setCreateOpen] = useState(false);
  const [endTarget, setEndTarget] = useState<Allocation | null>(null);
  const [historyAllocationId, setHistoryAllocationId] = useState<string | undefined>();
  const [skillsTarget, setSkillsTarget] = useState<Allocation | null>(null);

  const { data: project, isLoading, isError } = useProject(id);
  const { data: allocations = [], isLoading: allocationsLoading } = useProjectAllocations(id);

  const columns = useMemo<readonly DataTableColumn<Allocation>[]>(
    () => [
      { key: 'employeeName', label: 'Employee' },
      { key: 'roleName', label: 'Role', render: (row) => row.roleName ?? '—' },
      { key: 'allocationPct', label: '%', render: (row) => `${row.allocationPct}%` },
      {
        key: 'lifecycleStatus',
        label: 'Status',
        render: (row) => (
          <Stack direction="row" spacing={1} alignItems="center">
            <StatusChip status={row.lifecycleStatus} />
            {row.overrideFlag ? <Chip label="Override" size="small" color="warning" /> : null}
          </Stack>
        )
      },
      {
        key: 'dates',
        label: 'Dates',
        render: (row) => `${row.startDate} → ${row.endDate ?? row.expectedEndDate ?? 'open'}`
      },
      {
        key: 'actions',
        label: 'Actions',
        render: (row) => (
          <Stack direction="row" spacing={1}>
            <Button size="small" onClick={() => setHistoryAllocationId(row.id)}>
              History
            </Button>
            <Button size="small" onClick={() => setSkillsTarget(row)}>
              Skills
            </Button>
            {canWriteAllocation && row.lifecycleStatus !== 'TERMINATED' ? (
              <Button size="small" color="warning" onClick={() => setEndTarget(row)}>
                End
              </Button>
            ) : null}
          </Stack>
        )
      }
    ],
    [canWriteAllocation]
  );

  if (isLoading) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isError || !project) {
    return (
      <Box>
        <Typography color="error">Project not found.</Typography>
        <Button sx={{ mt: 2 }} onClick={() => navigate('/workforce/projects')}>
          Back to Projects
        </Button>
      </Box>
    );
  }

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/workforce/projects')} sx={{ mb: 2 }}>
        Back to Projects
      </Button>

      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4">{project.name}</Typography>
          <Typography color="text.secondary">{project.code}</Typography>
        </Box>
        <StatusChip status={project.status} />
      </Stack>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Stack spacing={1}>
            <Typography><strong>Client:</strong> {project.clientName}</Typography>
            <Typography>
              <strong>Vertical:</strong> {[project.verticalN1, project.verticalN2].filter(Boolean).join(' / ') || '—'}
            </Typography>
            <Typography><strong>Project Manager:</strong> {project.projectManagerName ?? '—'}</Typography>
            <Typography><strong>Horizontal:</strong> {project.horizontalNodeName ?? '—'}</Typography>
            <Typography>
              <strong>Dates:</strong> {project.startDate ?? '—'} → {project.endDate ?? '—'}
            </Typography>
            {project.notes && <Typography><strong>Notes:</strong> {project.notes}</Typography>}
          </Stack>
        </CardContent>
      </Card>

      <Tabs value={tab} onChange={(_, value) => setTab(value)} sx={{ mb: 2 }}>
        <Tab label="Allocations" />
      </Tabs>

      {tab === 0 && (
        <Card>
          <CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h6">Allocations</Typography>
              {canWriteAllocation ? (
                <Button onClick={() => setCreateOpen(true)}>Add Allocation</Button>
              ) : null}
            </Stack>
            <DataTable
              columns={columns}
              rows={allocations}
              loading={allocationsLoading}
              emptyMessage="No allocations on this project yet."
            />
          </CardContent>
        </Card>
      )}

      <AllocationCreateDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        defaultProjectId={project.id}
      />
      <AllocationEndDialog
        open={Boolean(endTarget)}
        allocation={endTarget}
        onClose={() => setEndTarget(null)}
      />
      <AllocationHistoryDialog
        open={Boolean(historyAllocationId)}
        allocationId={historyAllocationId}
        onClose={() => setHistoryAllocationId(undefined)}
      />
      <EngagementSkillsDialog
        open={Boolean(skillsTarget)}
        allocationId={skillsTarget?.id}
        employeeName={skillsTarget?.employeeName}
        projectName={skillsTarget?.projectName}
        lifecycleStatus={skillsTarget?.lifecycleStatus}
        onClose={() => setSkillsTarget(null)}
      />
    </Box>
  );
}

export default WorkforceProjectDetailPage;
