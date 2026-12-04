import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Alert, Autocomplete, Box, Button, CircularProgress, Paper, Stack, TextField, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import RequestSkillsEditor from '@features/staffing/RequestSkillsEditor';
import {
  EMPTY_STAFFING_FORM,
  buildStaffingPayload,
  formFromRequest,
  mapFieldErrors,
  validateStaffingForm,
  type StaffingFormErrors,
  type StaffingFormState
} from '@features/staffing/staffingFormValidation';
import { formatEnumLabel, getApiErrorInfo } from '@features/staffing/staffingRules';
import {
  useCreateStaffingRequest,
  useStaffingRequest,
  useUpdateStaffingRequest
} from '@features/staffing/staffingApi';
import { useProjects } from '@features/workforce/workforceApi';
import { useToast } from '../../../lib/ToastProvider';
import { WorkforcePageHeader } from '../../../components/WorkforcePageHeader';
import { StaffingRequestStatus } from '../../../types/enums';

interface ProjectOption {
  id: string;
  name: string;
  code: string;
}

const projectLabel = (project: ProjectOption): string => `${project.name} (${project.code})`;

function StaffingRequestFormPage(): JSX.Element {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const { data: request, isLoading, isError } = useStaffingRequest(id);
  const createRequest = useCreateStaffingRequest();
  const updateRequest = useUpdateStaffingRequest();

  const [form, setForm] = useState<StaffingFormState>(EMPTY_STAFFING_FORM);
  const [errors, setErrors] = useState<StaffingFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [hydratedId, setHydratedId] = useState<string | null>(null);
  const [projectSearch, setProjectSearch] = useState('');

  const { data: projectsPage } = useProjects({ search: projectSearch || undefined, size: 20 });

  useEffect(() => {
    if (request && hydratedId !== request.id) {
      setForm(formFromRequest(request));
      setHydratedId(request.id);
    }
  }, [request, hydratedId]);

  const projectOptions = useMemo<ProjectOption[]>(() => {
    const options: ProjectOption[] = (projectsPage?.content ?? [])
      .filter((project) => project.status !== 'CLOSED')
      .map((project) => ({ id: project.id, name: project.name, code: project.code }));
    if (request && !options.some((option) => option.id === request.projectId)) {
      options.unshift({ id: request.projectId, name: request.projectName, code: request.projectCode });
    }
    return options;
  }, [projectsPage?.content, request]);

  const selectedProject = projectOptions.find((option) => option.id === form.projectId) ?? null;

  const readOnly = isEdit && Boolean(request) && request?.status !== StaffingRequestStatus.OPEN;
  const projectLocked = isEdit && (request?.candidateCount ?? 0) > 0;
  const pending = createRequest.isPending || updateRequest.isPending;

  const setField = <K extends keyof StaffingFormState>(key: K, value: StaffingFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const validationErrors = validateStaffingForm(form, request?.acceptedCount ?? 1);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    const payload = buildStaffingPayload(form);
    try {
      const saved =
        isEdit && id
          ? await updateRequest.mutateAsync({ id, payload })
          : await createRequest.mutateAsync(payload);
      showToast(isEdit ? 'Staffing request updated.' : 'Staffing request created.', 'success');
      navigate(`/workforce/staffing/${saved.id}`);
    } catch (error) {
      const info = getApiErrorInfo(error, 'Unable to save the staffing request.');
      const { errors: mapped, unmapped } = mapFieldErrors(info.fieldErrors);
      setErrors((current) => ({ ...current, ...mapped }));
      if (Object.keys(mapped).length === 0 || unmapped.length > 0 || info.status === 409 || info.status === 404) {
        setFormError(
          unmapped.length > 0
            ? `${info.message} ${unmapped.map((entry) => `${entry.field}: ${entry.message}`).join('; ')}`
            : info.message
        );
      }
    }
  };

  if (isEdit && isLoading) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isEdit && (isError || !request)) {
    return (
      <Box>
        <Typography color="error">Staffing request not found.</Typography>
        <Button sx={{ mt: 2 }} onClick={() => navigate('/workforce/staffing')}>
          Back to Staffing
        </Button>
      </Box>
    );
  }

  const title = isEdit ? 'Edit staffing request' : 'New staffing request';

  return (
    <Box>
      <WorkforcePageHeader
        title={title}
        breadcrumbs={[
          { label: 'Workforce', to: '/workforce/dashboard' },
          { label: 'Staffing', to: '/workforce/staffing' },
          { label: title }
        ]}
      />

      {readOnly && request ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          This request is {formatEnumLabel(request.status)} and can no longer be edited. Only OPEN requests are
          editable.
        </Alert>
      ) : null}
      {projectLocked ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          The project cannot be changed once candidates have been shortlisted.
        </Alert>
      ) : null}
      {formError ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {formError}
        </Alert>
      ) : null}

      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
        <Box component="form" noValidate onSubmit={handleSubmit} aria-label={title}>
          <Stack spacing={2.5}>
            <Autocomplete
              options={projectOptions}
              value={selectedProject}
              disabled={readOnly || projectLocked}
              onChange={(_, value) => setField('projectId', value?.id ?? '')}
              onInputChange={(_, value, reason) => {
                if (reason === 'input') {
                  setProjectSearch(value);
                }
              }}
              getOptionLabel={projectLabel}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderInput={(params) => (
                <TextField {...params} label="Project" required error={Boolean(errors.projectId)} helperText={errors.projectId} />
              )}
            />
            <TextField
              label="Requested role"
              value={form.requestedRole}
              onChange={(event) => setField('requestedRole', event.target.value)}
              required
              disabled={readOnly}
              error={Boolean(errors.requestedRole)}
              helperText={errors.requestedRole}
              inputProps={{ maxLength: 200 }}
            />
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField
                label="Number of resources"
                type="number"
                inputProps={{ min: request?.acceptedCount || 1, step: 1 }}
                value={form.numberOfResources}
                onChange={(event) => setField('numberOfResources', event.target.value)}
                required
                fullWidth
                disabled={readOnly}
                error={Boolean(errors.numberOfResources)}
                helperText={errors.numberOfResources}
              />
              <TextField
                label="Allocation %"
                type="number"
                inputProps={{ min: 1, max: 100, step: 1 }}
                value={form.allocationPct}
                onChange={(event) => setField('allocationPct', event.target.value)}
                required
                fullWidth
                disabled={readOnly}
                error={Boolean(errors.allocationPct)}
                helperText={errors.allocationPct}
              />
            </Stack>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField
                label="Seniority needed"
                value={form.seniorityNeeded}
                onChange={(event) => setField('seniorityNeeded', event.target.value)}
                fullWidth
                disabled={readOnly}
                error={Boolean(errors.seniorityNeeded)}
                helperText={errors.seniorityNeeded ?? 'Informational — compared with the employee’s seniority as text.'}
              />
              <TextField
                label="Range code"
                value={form.rangeCode}
                onChange={(event) => setField('rangeCode', event.target.value)}
                fullWidth
                disabled={readOnly}
                error={Boolean(errors.rangeCode)}
                helperText={errors.rangeCode}
              />
            </Stack>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField
                label="Start date"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={form.startDate}
                onChange={(event) => setField('startDate', event.target.value)}
                required
                fullWidth
                disabled={readOnly}
                error={Boolean(errors.startDate)}
                helperText={errors.startDate}
              />
              <TextField
                label="End date"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={form.endDate}
                onChange={(event) => setField('endDate', event.target.value)}
                fullWidth
                disabled={readOnly}
                error={Boolean(errors.endDate)}
                helperText={errors.endDate}
              />
            </Stack>
            <TextField
              label="Notes"
              value={form.notes}
              onChange={(event) => setField('notes', event.target.value)}
              multiline
              minRows={2}
              disabled={readOnly}
              error={Boolean(errors.notes)}
              helperText={errors.notes}
            />

            <RequestSkillsEditor
              value={form.skills}
              onChange={(rows) => setField('skills', rows)}
              error={errors.skills}
              disabled={readOnly}
            />

            <Stack direction="row" spacing={2} justifyContent="flex-end">
              <Button onClick={() => navigate(isEdit && id ? `/workforce/staffing/${id}` : '/workforce/staffing')}>
                Cancel
              </Button>
              {!readOnly ? (
                <Button type="submit" variant="contained" disabled={pending}>
                  {pending ? 'Saving…' : isEdit ? 'Save changes' : 'Create request'}
                </Button>
              ) : null}
            </Stack>
          </Stack>
        </Box>
      </Paper>
    </Box>
  );
}

export default StaffingRequestFormPage;
