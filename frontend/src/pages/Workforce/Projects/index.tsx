import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DataTable, StatusChip, WorkforcePageHeader } from '../../../components';
import type { DataTableColumn } from '../../../components';
import {
  buildHorizontalNodeLabel,
  getLeafHorizontalNodes,
  useClients,
  useCreateClient,
  useCreateProject,
  useHorizontalNodes,
  useProjectManagers,
  useProjects,
  useVerticalTaxonomy
} from '@features/workforce/workforceApi';
import useAuthStore from '@store/authStore';
import { UserRole } from '../../../types/enums';
import type { ClientRequest, Project, ProjectRequest, ProjectStatus } from '../../../types/workforce.types';

const PROJECT_STATUS_OPTIONS: ProjectStatus[] = ['ACTIVE', 'PIPELINE', 'CLOSED'];

interface ProjectFormState {
  clientId: string;
  projectManagerId: string;
  horizontalNodeId: string;
  name: string;
  code: string;
  country: string;
  status: ProjectStatus;
  startDate: string;
  endDate: string;
  notes: string;
}

const EMPTY_PROJECT_FORM: ProjectFormState = {
  clientId: '',
  projectManagerId: '',
  horizontalNodeId: '',
  name: '',
  code: '',
  country: '',
  status: 'ACTIVE',
  startDate: '',
  endDate: '',
  notes: ''
};

interface ClientFormState {
  name: string;
  verticalN1: string;
  verticalN2: string;
}

const EMPTY_CLIENT_FORM: ClientFormState = { name: '', verticalN1: '', verticalN2: '' };

function WorkforceProjectsPage(): JSX.Element {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const canWrite = user?.role === UserRole.ADMIN || user?.role === UserRole.PMO;

  const status = (searchParams.get('status') ?? '') as ProjectStatus | '';
  const page = Number(searchParams.get('page') ?? '0') || 0;
  const size = Number(searchParams.get('size') ?? '20') || 20;
  const searchValue = searchParams.get('search') ?? '';
  const [searchInput, setSearchInput] = useState(searchValue);

  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [clientDialogOpen, setClientDialogOpen] = useState(false);
  const [projectForm, setProjectForm] = useState<ProjectFormState>(EMPTY_PROJECT_FORM);
  const [clientForm, setClientForm] = useState<ClientFormState>(EMPTY_CLIENT_FORM);

  useEffect(() => {
    setSearchInput(searchValue);
  }, [searchValue]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed === searchValue) return;
      const next = new URLSearchParams(searchParams);
      if (trimmed) next.set('search', trimmed);
      else next.delete('search');
      next.set('page', '0');
      setSearchParams(next);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput, searchParams, searchValue, setSearchParams]);

  const filters = useMemo(
    () => ({
      search: searchValue || undefined,
      status: status || undefined,
      page,
      size
    }),
    [page, searchValue, size, status]
  );

  const { data: projectsPage, isLoading } = useProjects(filters);
  const { data: clientsPage } = useClients();
  const { data: horizontalNodes = [] } = useHorizontalNodes();
  const { data: projectManagers = [] } = useProjectManagers();
  const { data: verticalTaxonomy = [] } = useVerticalTaxonomy();
  const createProject = useCreateProject();
  const createClient = useCreateClient();

  const verticalN1Options = useMemo(
    () => Array.from(new Set(verticalTaxonomy.map((item) => item.verticalN1))),
    [verticalTaxonomy]
  );

  const verticalN2Options = useMemo(
    () =>
      clientForm.verticalN1
        ? verticalTaxonomy
            .filter((item) => item.verticalN1 === clientForm.verticalN1 && item.verticalN2)
            .map((item) => item.verticalN2 as string)
        : [],
    [clientForm.verticalN1, verticalTaxonomy]
  );

  const leafNodes = useMemo(() => getLeafHorizontalNodes(horizontalNodes), [horizontalNodes]);

  const columns: DataTableColumn<Project>[] = [
    { key: 'name', label: 'Project', render: (row) => row.name },
    { key: 'code', label: 'Code', render: (row) => row.code },
    { key: 'clientName', label: 'Client', render: (row) => row.clientName },
    {
      key: 'vertical',
      label: 'Vertical',
      render: (row) => [row.verticalN1, row.verticalN2].filter(Boolean).join(' / ') || '—'
    },
    { key: 'projectManagerName', label: 'PM', render: (row) => row.projectManagerName ?? '—' },
    { key: 'horizontalNodeName', label: 'Horizontal', render: (row) => row.horizontalNodeName ?? '—' },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> }
  ];

  const handleCreateProject = async (): Promise<void> => {
    const payload: ProjectRequest = {
      clientId: projectForm.clientId,
      projectManagerId: projectForm.projectManagerId || undefined,
      horizontalNodeId: projectForm.horizontalNodeId || undefined,
      name: projectForm.name,
      code: projectForm.code,
      country: projectForm.country || undefined,
      status: projectForm.status,
      startDate: projectForm.startDate || undefined,
      endDate: projectForm.endDate || undefined,
      notes: projectForm.notes || undefined
    };
    const created = await createProject.mutateAsync(payload);
    setProjectDialogOpen(false);
    setProjectForm(EMPTY_PROJECT_FORM);
    navigate(`/workforce/projects/${created.id}`);
  };

  const handleCreateClient = async (): Promise<void> => {
    const payload: ClientRequest = {
      name: clientForm.name,
      verticalN1: clientForm.verticalN1 || undefined,
      verticalN2: clientForm.verticalN2 || undefined,
      status: 'ACTIVE'
    };
    const created = await createClient.mutateAsync(payload);
    setClientDialogOpen(false);
    setClientForm(EMPTY_CLIENT_FORM);
    setProjectForm((current) => ({ ...current, clientId: created.id }));
    setProjectDialogOpen(true);
  };

  return (
    <Box>
      <WorkforcePageHeader
        title="Projects"
        description="Client catalogue and project engagements."
        actions={
          canWrite ? (
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" onClick={() => setClientDialogOpen(true)}>
                New Client
              </Button>
              <Button variant="contained" onClick={() => setProjectDialogOpen(true)}>
                New Project
              </Button>
            </Stack>
          ) : undefined
        }
      />

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2 }}>
        <TextField
          label="Search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          size="small"
          sx={{ minWidth: 240 }}
        />
        <TextField
          select
          label="Status"
          value={status}
          onChange={(event) => {
            const next = new URLSearchParams(searchParams);
            if (event.target.value) next.set('status', event.target.value);
            else next.delete('status');
            next.set('page', '0');
            setSearchParams(next);
          }}
          size="small"
          sx={{ minWidth: 180 }}
        >
          <MenuItem value="">All</MenuItem>
          {PROJECT_STATUS_OPTIONS.map((option) => (
            <MenuItem key={option} value={option}>
              {option}
            </MenuItem>
          ))}
        </TextField>
      </Stack>

      <DataTable
        columns={columns}
        rows={projectsPage?.content ?? []}
        loading={isLoading}
        emptyMessage="No projects yet. Create a client and project to get started."
        onRowClick={(row) => navigate(`/workforce/projects/${row.id}`)}
        pagination={{
          page,
          size,
          total: projectsPage?.totalElements ?? 0,
          onPageChange: (nextPage) => {
            const next = new URLSearchParams(searchParams);
            next.set('page', String(nextPage));
            setSearchParams(next);
          },
          onSizeChange: (nextSize) => {
            const next = new URLSearchParams(searchParams);
            next.set('size', String(nextSize));
            next.set('page', '0');
            setSearchParams(next);
          }
        }}
      />

      <Dialog open={projectDialogOpen} onClose={() => setProjectDialogOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Create Project</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select
              label="Client"
              value={projectForm.clientId}
              onChange={(event) => setProjectForm((current) => ({ ...current, clientId: event.target.value }))}
              required
              fullWidth
            >
              {(clientsPage?.content ?? []).map((client) => (
                <MenuItem key={client.id} value={client.id}>
                  {client.name}
                  {client.verticalN1 ? ` — ${client.verticalN1}${client.verticalN2 ? ` / ${client.verticalN2}` : ''}` : ''}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Project Manager"
              value={projectForm.projectManagerId}
              onChange={(event) => setProjectForm((current) => ({ ...current, projectManagerId: event.target.value }))}
              fullWidth
            >
              <MenuItem value="">None</MenuItem>
              {projectManagers.map((pm) => (
                <MenuItem key={pm.id} value={pm.id}>
                  {pm.employeeName}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Horizontal Node"
              value={projectForm.horizontalNodeId}
              onChange={(event) => setProjectForm((current) => ({ ...current, horizontalNodeId: event.target.value }))}
              fullWidth
            >
              <MenuItem value="">None</MenuItem>
              {leafNodes.map((node) => (
                <MenuItem key={node.id} value={node.id}>
                  {buildHorizontalNodeLabel(node, horizontalNodes)}
                </MenuItem>
              ))}
            </TextField>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField
                label="Name"
                value={projectForm.name}
                onChange={(event) => setProjectForm((current) => ({ ...current, name: event.target.value }))}
                required
                fullWidth
              />
              <TextField
                label="Code"
                value={projectForm.code}
                onChange={(event) => setProjectForm((current) => ({ ...current, code: event.target.value }))}
                required
                fullWidth
              />
            </Stack>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField
                label="Start Date"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={projectForm.startDate}
                onChange={(event) => setProjectForm((current) => ({ ...current, startDate: event.target.value }))}
                fullWidth
              />
              <TextField
                label="End Date"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={projectForm.endDate}
                onChange={(event) => setProjectForm((current) => ({ ...current, endDate: event.target.value }))}
                fullWidth
              />
            </Stack>
            <TextField
              select
              label="Status"
              value={projectForm.status}
              onChange={(event) =>
                setProjectForm((current) => ({ ...current, status: event.target.value as ProjectStatus }))
              }
              fullWidth
            >
              {PROJECT_STATUS_OPTIONS.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Notes"
              value={projectForm.notes}
              onChange={(event) => setProjectForm((current) => ({ ...current, notes: event.target.value }))}
              multiline
              minRows={2}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setProjectDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!projectForm.clientId || !projectForm.name || !projectForm.code || createProject.isPending}
            onClick={() => void handleCreateProject()}
          >
            Create
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={clientDialogOpen} onClose={() => setClientDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Create Client</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Client Name"
              value={clientForm.name}
              onChange={(event) => setClientForm((current) => ({ ...current, name: event.target.value }))}
              required
              fullWidth
            />
            <TextField
              select
              label="Vertical N-1"
              value={clientForm.verticalN1}
              onChange={(event) =>
                setClientForm((current) => ({ ...current, verticalN1: event.target.value, verticalN2: '' }))
              }
              fullWidth
            >
              <MenuItem value="">None</MenuItem>
              {verticalN1Options.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Vertical N-2"
              value={clientForm.verticalN2}
              onChange={(event) => setClientForm((current) => ({ ...current, verticalN2: event.target.value }))}
              disabled={!clientForm.verticalN1}
              fullWidth
            >
              <MenuItem value="">None</MenuItem>
              {verticalN2Options.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setClientDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!clientForm.name || createClient.isPending}
            onClick={() => void handleCreateClient()}
          >
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default WorkforceProjectsPage;
