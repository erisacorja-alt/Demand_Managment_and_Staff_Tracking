import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import { useNavigate, useSearchParams } from 'react-router-dom';
import DataTable from '../../components/DataTable';
import type { DataTableColumn } from '../../components/DataTable';
import { useEmployees } from '@features/employee/employeeApi';
import { useExportSkillMatrix } from '@features/export/exportApi';
import { useAuthStore } from '@store/authStore';
import { UserRole } from '../../types/enums';
import type { EmploymentStatus } from '../../types/enums';
import type { Employee } from '../../types/employee.types';

const EMPLOYMENT_STATUS_OPTIONS = ['ACTIVE', 'INACTIVE', 'NEW_HIRE', 'PENDING_VALIDATION'] as const;

const statusChipStyles: Record<string, { color: string; backgroundColor: string }> = {
  ACTIVE:              { color: '#065f46', backgroundColor: '#d1fae5' },
  INACTIVE:            { color: '#374151', backgroundColor: '#F3F4F6' },
  NEW_HIRE:            { color: '#1e40af', backgroundColor: '#dbeafe' },
  PENDING_VALIDATION:  { color: '#92400e', backgroundColor: '#fef3c7' }
};

const formatEmploymentStatus = (status?: string): string =>
  status
    ? status
        .split('_')
        .join(' ')
        .toLowerCase()
        .replace(/(^|\s)\S/g, (letter: string) => letter.toUpperCase())
    : '—';

const EmployeesPage = (): JSX.Element => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);

  const searchValue = searchParams.get('search') ?? '';
  const page = Number(searchParams.get('page') ?? '0') || 0;
  const size = Number(searchParams.get('size') ?? '20') || 20;
  const organizationUnit = searchParams.get('organizationUnit') ?? '';
  const employmentStatus = (searchParams.get('employmentStatus') ?? '') as EmploymentStatus | '';

  const [searchInput, setSearchInput] = useState(searchValue);

  useEffect(() => {
    setSearchInput(searchValue);
  }, [searchValue]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const trimmedSearch = searchInput.trim();

      if (trimmedSearch === searchValue) {
        return;
      }

      const nextParams = new URLSearchParams(searchParams);

      if (trimmedSearch) {
        nextParams.set('search', trimmedSearch);
      } else {
        nextParams.delete('search');
      }

      nextParams.set('page', '0');
      setSearchParams(nextParams);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [searchInput, searchParams, searchValue, setSearchParams]);

  const filters = useMemo(
    () => ({
      search: searchParams.get('search') ?? undefined,
      organizationUnit: organizationUnit || undefined,
      employmentStatus: employmentStatus || undefined,
      page,
      size
    }),
    [employmentStatus, organizationUnit, page, searchParams, size]
  );

  const { data, isLoading, error } = useEmployees(filters);
  const exportSkillMatrix = useExportSkillMatrix();

  const updateParams = (updates: Record<string, string | null>) => {
    const nextParams = new URLSearchParams(searchParams);

    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        nextParams.set(key, value);
      } else {
        nextParams.delete(key);
      }
    });

    nextParams.set('page', updates.page ?? '0');

    if (nextParams.toString() !== searchParams.toString()) {
      setSearchParams(nextParams);
    }
  };

  const columns: DataTableColumn<Employee>[] = [
    {
      key: 'name',
      label: 'Name',
      render: (employee: Employee) => `${employee.firstName} ${employee.lastName}`
    },
    { key: 'email', label: 'Email' },
    {
      key: 'jobTitle',
      label: 'Job Title',
      render: (employee: Employee) => employee.jobTitle || '—'
    },
    {
      key: 'organizationUnit',
      label: 'Org Unit',
      render: (employee: Employee) => employee.organizationUnit || '—'
    },
    {
      key: 'employmentStatus',
      label: 'Status',
      render: (employee: Employee) => (
        <Chip
          label={formatEmploymentStatus(employee.employmentStatus)}
          size="small"
          sx={statusChipStyles[employee.employmentStatus] ?? { color: '#374151', backgroundColor: '#F3F4F6' }}
        />
      )
    }
  ];

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2}>
        <Box>
          <Typography variant="h4">Employees</Typography>
          <Typography color="text.secondary">Browse and manage employee records.</Typography>
        </Box>
        {user?.role === UserRole.ADMIN ? (
          <Button onClick={() => navigate('/employees/new')}>Add Employee</Button>
        ) : null}
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          disabled={exportSkillMatrix.isPending}
          onClick={() => exportSkillMatrix.mutate()}
        >
          Download Excel
        </Button>
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <Paper variant="outlined" sx={{ p: 2, flexGrow: 1 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <TextField
          fullWidth
          label="Search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search by name or email"
        />
        <TextField
          fullWidth
          label="Organization Unit"
          value={organizationUnit}
          onChange={(event) => updateParams({ organizationUnit: event.target.value || null, page: '0' })}
        />
        <TextField
          select
          fullWidth
          label="Employment Status"
          value={employmentStatus}
          onChange={(event) => updateParams({ employmentStatus: event.target.value || null, page: '0' })}
        >
          <MenuItem value="">All statuses</MenuItem>
          {EMPLOYMENT_STATUS_OPTIONS.map((status) => (
            <MenuItem key={status} value={status}>
              {formatEmploymentStatus(status)}
            </MenuItem>
          ))}
        </TextField>
          </Stack>
        </Paper>
      </Stack>

      <DataTable<Employee>
        columns={columns}
        rows={data?.content ?? []}
        loading={isLoading}
        error={error instanceof Error ? error.message : null}
        emptyMessage="No employees found."
        onRowClick={(employee: Employee) => navigate(`/employees/${employee.id}`)}
        pagination={{
          page: data?.number ?? page,
          size: data?.size ?? size,
          total: data?.totalElements ?? 0,
          onPageChange: (nextPage: number) => updateParams({ page: String(nextPage) }),
          onSizeChange: (nextSize: number) => updateParams({ size: String(nextSize), page: '0' })
        }}
      />
    </Stack>
  );
};

export default EmployeesPage;
