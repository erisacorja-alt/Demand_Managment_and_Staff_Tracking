import { useEffect, useMemo, useState } from 'react';
import { Autocomplete, Box, Button, MenuItem, Paper, Stack, TextField } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import FillProgress from '@features/staffing/FillProgress';
import { readPageMeta, useStaffingRequests } from '@features/staffing/staffingApi';
import { formatEnumLabel } from '@features/staffing/staffingRules';
import { useProject, useProjects } from '@features/workforce/workforceApi';
import { DataTable, StatusChip, WorkforcePageHeader } from '../../../components';
import type { DataTableColumn } from '../../../components';
import { StaffingFillState, StaffingRequestStatus } from '../../../types/enums';
import type { StaffingRequest, StaffingRequestFilters } from '../../../types/staffing.types';

interface ProjectOption {
  id: string;
  name: string;
  code: string;
}

const STATUS_OPTIONS = Object.values(StaffingRequestStatus);
const FILL_STATE_OPTIONS = Object.values(StaffingFillState);

const parseEnum = <T extends string>(value: string | null, options: readonly T[]): T | undefined =>
  options.find((option) => option === value);

function StaffingRequestListPage(): JSX.Element {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const status = parseEnum(searchParams.get('status'), STATUS_OPTIONS);
  const fillState = parseEnum(searchParams.get('fillState'), FILL_STATE_OPTIONS);
  const projectId = searchParams.get('projectId') ?? '';
  const search = searchParams.get('search') ?? '';
  const startFrom = searchParams.get('startFrom') ?? '';
  const startTo = searchParams.get('startTo') ?? '';
  const page = Math.max(0, Number(searchParams.get('page') ?? '0') || 0);
  const size = Number(searchParams.get('size') ?? '20') || 20;

  const [searchInput, setSearchInput] = useState(search);
  const [projectSearch, setProjectSearch] = useState('');

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  const updateParams = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
    });
    if (resetPage && !('page' in updates)) {
      next.delete('page');
    }
    setSearchParams(next);
  };

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) {
      return undefined;
    }
    const timeout = window.setTimeout(() => updateParams({ search: trimmed || null }), 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]); // eslint-disable-line react-hooks/exhaustive-deps

  const filters = useMemo<StaffingRequestFilters>(
    () => ({
      status,
      fillState,
      projectId: projectId || undefined,
      search: search || undefined,
      startFrom: startFrom || undefined,
      startTo: startTo || undefined,
      page,
      size,
      sort: 'createdAt,desc'
    }),
    [fillState, page, projectId, search, size, startFrom, startTo, status]
  );

  const { data, isLoading, error } = useStaffingRequests(filters);
  const { data: projectsPage } = useProjects({ search: projectSearch || undefined, size: 20 });
  const { data: selectedProjectData } = useProject(projectId || undefined);

  const projectOptions = useMemo<ProjectOption[]>(() => {
    const options = (projectsPage?.content ?? []).map((project) => ({
      id: project.id,
      name: project.name,
      code: project.code
    }));
    if (selectedProjectData && !options.some((option) => option.id === selectedProjectData.id)) {
      options.unshift({ id: selectedProjectData.id, name: selectedProjectData.name, code: selectedProjectData.code });
    }
    return options;
  }, [projectsPage?.content, selectedProjectData]);
  const selectedProject = projectOptions.find((option) => option.id === projectId) ?? null;

  const meta = readPageMeta(data, size);

  const columns: DataTableColumn<StaffingRequest>[] = [
    {
      key: 'project',
      label: 'Project',
      render: (row) => `${row.projectName} (${row.projectCode})`
    },
    { key: 'requestedRole', label: 'Role' },
    { key: 'seniorityNeeded', label: 'Seniority', render: (row) => row.seniorityNeeded ?? '—' },
    {
      key: 'resources',
      label: 'Resources',
      render: (row) => <FillProgress accepted={row.acceptedCount} total={row.numberOfResources} compact />
    },
    {
      key: 'dates',
      label: 'Dates',
      render: (row) => `${row.startDate} → ${row.endDate ?? 'open'}`
    },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> }
  ];

  return (
    <Box>
      <WorkforcePageHeader
        title="Staffing Requests"
        description="Demand requests and their staffing progress."
        breadcrumbs={[{ label: 'Workforce', to: '/workforce/dashboard' }, { label: 'Staffing' }]}
        actions={
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <Button variant="contained" onClick={() => navigate('/workforce/staffing/new')}>
              New request
            </Button>
            <Button variant="outlined" onClick={() => navigate('/workforce/staffing/dashboard')}>
              Staffing dashboard
            </Button>
          </Stack>
        }
      />

      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} flexWrap="wrap" useFlexGap>
          <TextField
            label="Search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Role, project name or code"
            sx={{ minWidth: 220, flex: 1 }}
          />
          <TextField
            select
            label="Status"
            value={status ?? ''}
            onChange={(event) => updateParams({ status: event.target.value || null })}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="">All statuses</MenuItem>
            {STATUS_OPTIONS.map((option) => (
              <MenuItem key={option} value={option}>
                {formatEnumLabel(option)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Fill state"
            value={fillState ?? ''}
            onChange={(event) => updateParams({ fillState: event.target.value || null })}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="">Any fill state</MenuItem>
            {FILL_STATE_OPTIONS.map((option) => (
              <MenuItem key={option} value={option}>
                {formatEnumLabel(option)}
              </MenuItem>
            ))}
          </TextField>
          <Autocomplete
            options={projectOptions}
            value={selectedProject}
            onChange={(_, value) => updateParams({ projectId: value?.id ?? null })}
            onInputChange={(_, value, reason) => {
              if (reason === 'input') {
                setProjectSearch(value);
              }
            }}
            getOptionLabel={(option) => `${option.name} (${option.code})`}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            sx={{ minWidth: 240 }}
            renderInput={(params) => <TextField {...params} label="Project" />}
          />
          <TextField
            label="Starts from"
            type="date"
            InputLabelProps={{ shrink: true }}
            value={startFrom}
            onChange={(event) => updateParams({ startFrom: event.target.value || null })}
          />
          <TextField
            label="Starts to"
            type="date"
            InputLabelProps={{ shrink: true }}
            value={startTo}
            onChange={(event) => updateParams({ startTo: event.target.value || null })}
          />
        </Stack>
      </Paper>

      <DataTable<StaffingRequest>
        columns={columns}
        rows={data?.content ?? []}
        loading={isLoading}
        error={error instanceof Error ? error.message : null}
        emptyMessage="No staffing requests yet."
        onRowClick={(row) => navigate(`/workforce/staffing/${row.id}`)}
        pagination={{
          page: meta.number,
          size: meta.size,
          total: meta.total,
          onPageChange: (nextPage) => updateParams({ page: String(nextPage) }, false),
          onSizeChange: (nextSize) => updateParams({ size: String(nextSize), page: null }, false)
        }}
      />
    </Box>
  );
}

export default StaffingRequestListPage;
