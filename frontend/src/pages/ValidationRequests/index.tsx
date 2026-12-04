import { useEffect, useMemo, useState } from 'react';
import { Box, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DataTable, StatusChip } from '../../components';
import type { DataTableColumn } from '../../components';
import { useValidationRequests } from '@features/validation/validationApi';
import { ValidationRequestStatus } from '../../types/enums';
import type { ValidationRequest } from '../../types/validation.types';

const REQUEST_STATUS_OPTIONS = Object.values(ValidationRequestStatus);

const formatDate = (value: string): string => new Date(value).toLocaleDateString();

const ValidationRequestsPage = (): JSX.Element => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const employeeSearch = searchParams.get('employeeSearch') ?? '';
  const status = (searchParams.get('status') ?? '') as ValidationRequestStatus | '';
  const dateFrom = searchParams.get('dateFrom') ?? '';
  const dateTo = searchParams.get('dateTo') ?? '';
  const page = Number(searchParams.get('page') ?? '0') || 0;
  const size = Number(searchParams.get('size') ?? '20') || 20;

  const [searchInput, setSearchInput] = useState(employeeSearch);

  useEffect(() => {
    setSearchInput(employeeSearch);
  }, [employeeSearch]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed === employeeSearch) {
        return;
      }

      const next = new URLSearchParams(searchParams);
      if (trimmed) {
        next.set('employeeSearch', trimmed);
      } else {
        next.delete('employeeSearch');
      }
      next.set('page', '0');
      setSearchParams(next);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [employeeSearch, searchInput, searchParams, setSearchParams]);

  const filters = useMemo(
    () => ({
      employeeSearch: employeeSearch || undefined,
      status: status || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      page,
      size
    }),
    [dateFrom, dateTo, employeeSearch, page, size, status]
  );

  const { data, isLoading, error } = useValidationRequests(filters);

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
    });
    next.set('page', updates.page ?? '0');
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next);
    }
  };

  const columns: DataTableColumn<ValidationRequest>[] = [
    { key: 'employeeName', label: 'Employee Name' },
    {
      key: 'submittedAt',
      label: 'Submitted Date',
      render: (row) => formatDate(row.submittedAt)
    },
    { key: 'itemCount', label: 'Skill Count' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusChip status={row.status} />
    }
  ];

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Validation Requests</Typography>
        <Typography color="text.secondary">Review submitted employee skill validations.</Typography>
      </Box>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <TextField
          fullWidth
          label="Search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search by name or email"
        />
        <TextField
          select
          fullWidth
          label="Status"
          value={status}
          onChange={(event) => updateParams({ status: event.target.value || null, page: '0' })}
        >
          <MenuItem value="">All statuses</MenuItem>
          {REQUEST_STATUS_OPTIONS.map((option) => (
            <MenuItem key={option} value={option}>
              {option.replace(/_/g, ' ')}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          fullWidth
          label="Submitted From"
          type="date"
          value={dateFrom}
          onChange={(event) => updateParams({ dateFrom: event.target.value || null, page: '0' })}
          InputLabelProps={{ shrink: true }}
        />
        <TextField
          fullWidth
          label="Submitted To"
          type="date"
          value={dateTo}
          onChange={(event) => updateParams({ dateTo: event.target.value || null, page: '0' })}
          InputLabelProps={{ shrink: true }}
        />
        </Stack>
      </Paper>

      <DataTable<ValidationRequest>
        columns={columns}
        rows={data?.content ?? []}
        loading={isLoading}
        error={error instanceof Error ? error.message : null}
        emptyMessage="No validation requests found."
        onRowClick={(row) => navigate(`/validation-requests/${row.id}`)}
        pagination={{
          page: data?.number ?? page,
          size: data?.size ?? size,
          total: data?.totalElements ?? 0,
          onPageChange: (nextPage) => updateParams({ page: String(nextPage) }),
          onSizeChange: (nextSize) => updateParams({ size: String(nextSize), page: '0' })
        }}
      />
    </Stack>
  );
};

export default ValidationRequestsPage;
