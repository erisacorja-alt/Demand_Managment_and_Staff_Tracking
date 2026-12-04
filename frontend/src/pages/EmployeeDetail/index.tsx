import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Grid,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuthStore } from '@store/authStore';
import {
  useCreateEmployee,
  useEmployee,
  useUpdateEmployee
} from '@features/employee/employeeApi';
import { useEmployeeSkills } from '@features/employeeSkill/employeeSkillApi';
import {
  useEmployeeHorizontalAssignments,
  useEmployeeVerticalAssignments
} from '@features/workforce/employeeOrgApi';
import AllocationCreateDialog from '@features/allocation/AllocationCreateDialog';
import AllocationEndDialog from '@features/allocation/AllocationEndDialog';
import AllocationHistoryDialog from '@features/allocation/AllocationHistoryDialog';
import EngagementSkillsDialog from '@features/allocation/EngagementSkillsDialog';
import SubmitWorkflowDialog from '@features/workforce/SubmitWorkflowDialog';
import { useEmployeeAllocations } from '@features/allocation/allocationApi';
import { SkillLevelBadge, StatusChip } from '../../components';
import { UserRole } from '../../types/enums';
import type { EmploymentStatus } from '../../types/enums';
import type { Employee, EmployeeRequest } from '../../types/employee.types';
import type { Allocation } from '../../types/allocation.types';

const EMPLOYMENT_STATUS_OPTIONS = ['ACTIVE', 'INACTIVE', 'NEW_HIRE', 'PENDING_VALIDATION'] as const;
const DEFAULT_EMPLOYMENT_STATUS = 'ACTIVE' as EmploymentStatus;

const formatEmploymentStatus = (status?: string): string =>
  status
    ? status
        .split('_')
        .join(' ')
        .toLowerCase()
        .replace(/(^|\s)\S/g, (letter: string) => letter.toUpperCase())
    : '—';

const createEmptyForm = (): EmployeeRequest => ({
  employeeNumber: '',
  firstName: '',
  lastName: '',
  email: '',
  jobTitle: '',
  jobProfile: '',
  organizationUnit: '',
  location: '',
  managerId: '',
  employmentStatus: DEFAULT_EMPLOYMENT_STATUS
});

const mapEmployeeToForm = (employee: Employee): EmployeeRequest => ({
  employeeNumber: employee.employeeNumber,
  firstName: employee.firstName,
  lastName: employee.lastName,
  email: employee.email,
  jobTitle: employee.jobTitle ?? '',
  jobProfile: employee.jobProfile ?? '',
  organizationUnit: employee.organizationUnit ?? '',
  location: employee.location ?? '',
  managerId: employee.managerId ?? '',
  employmentStatus: employee.employmentStatus
});

const formatDate = (value?: string): string => (value ? new Date(value).toLocaleString() : '—');

const EmployeeDetailPage = (): JSX.Element => {
  const navigate = useNavigate();
  const { id = '' } = useParams();
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === UserRole.ADMIN;
  const canWriteAllocation =
    user?.role === UserRole.ADMIN ||
    user?.role === UserRole.PMO ||
    user?.role === UserRole.LINE_MANAGER ||
    user?.role === UserRole.HR_BUSINESS_PARTNER;
  const isCreateMode = id === 'new';

  const { data, isLoading, error } = useEmployee(id);
  const { data: skills = [] } = useEmployeeSkills(isCreateMode ? '' : id);
  const { data: horizontalAssignments = [] } = useEmployeeHorizontalAssignments(isCreateMode ? undefined : id);
  const { data: verticalAssignments = [] } = useEmployeeVerticalAssignments(isCreateMode ? undefined : id);
  const { data: allocations = [] } = useEmployeeAllocations(isCreateMode ? undefined : id);
  const createEmployee = useCreateEmployee();
  const updateEmployee = useUpdateEmployee();

  const [allocationCreateOpen, setAllocationCreateOpen] = useState(false);
  const [endTarget, setEndTarget] = useState<Allocation | null>(null);
  const [historyAllocationId, setHistoryAllocationId] = useState<string | undefined>();
  const canSubmitWorkflow = user?.role === UserRole.LINE_MANAGER;
  const [workflowTarget, setWorkflowTarget] = useState<Allocation | null>(null);
  const [skillsTarget, setSkillsTarget] = useState<Allocation | null>(null);

  const [isEditing, setIsEditing] = useState(isCreateMode);
  const [formValues, setFormValues] = useState<EmployeeRequest>(createEmptyForm);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof EmployeeRequest, string>>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (isCreateMode) {
      setIsEditing(true);
      setFormValues(createEmptyForm());
      return;
    }

    if (data) {
      setFormValues(mapEmployeeToForm(data));
      setIsEditing(false);
    }
  }, [data, isCreateMode]);

  const details = useMemo(
    () => [
      { label: 'Employee Number', value: formValues.employeeNumber },
      { label: 'First Name', value: formValues.firstName },
      { label: 'Last Name', value: formValues.lastName },
      { label: 'Email', value: formValues.email },
      { label: 'Job Title', value: formValues.jobTitle },
      { label: 'Job Profile', value: formValues.jobProfile },
      { label: 'Organization Unit', value: formValues.organizationUnit },
      { label: 'Location', value: formValues.location },
      { label: 'Manager', value: formValues.managerId },
      { label: 'Employment Status', value: formatEmploymentStatus(formValues.employmentStatus) },
      { label: 'Created At', value: formatDate(data?.createdAt) },
      { label: 'Updated At', value: formatDate(data?.updatedAt) }
    ],
    [data?.createdAt, data?.updatedAt, formValues]
  );

  const handleChange = (field: keyof EmployeeRequest, value: string) => {
    setFormValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof EmployeeRequest, string>> = {};

    (['employeeNumber', 'firstName', 'lastName', 'email'] as const).forEach((field) => {
      if (!formValues[field]?.trim()) {
        nextErrors[field] = 'Required';
      }
    });

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleCancel = () => {
    setSaveError(null);
    setFieldErrors({});

    if (isCreateMode) {
      navigate(-1);
      return;
    }

    if (data) {
      setFormValues(mapEmployeeToForm(data));
    }
    setIsEditing(false);
  };

  const handleSave = async () => {
    if (!validate()) {
      return;
    }

    const payload: EmployeeRequest = {
      ...formValues,
      managerId: formValues.managerId?.trim() || undefined,
      jobTitle: formValues.jobTitle?.trim() || undefined,
      jobProfile: formValues.jobProfile?.trim() || undefined,
      organizationUnit: formValues.organizationUnit?.trim() || undefined,
      location: formValues.location?.trim() || undefined
    };

    try {
      setSaveError(null);

      if (isCreateMode) {
        const created = await createEmployee.mutateAsync(payload);
        navigate(`/employees/${created.id}`, { replace: true });
        return;
      }

      const updated = await updateEmployee.mutateAsync({ id, payload });
      setFormValues(mapEmployeeToForm(updated));
      setIsEditing(false);
    } catch (mutationError) {
      setSaveError(mutationError instanceof Error ? mutationError.message : 'Unable to save employee.');
    }
  };

  const isSaving = createEmployee.isPending || updateEmployee.isPending;

  if (!isCreateMode && isLoading) {
    return (
      <Box sx={{ minHeight: 240, display: 'grid', placeItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!isCreateMode && error) {
    return (
      <Stack spacing={2}>
        <Button startIcon={<ArrowBackIcon />} variant="text" onClick={() => navigate(-1)} sx={{ alignSelf: 'flex-start' }}>
          Back
        </Button>
        <Alert severity="error">{error instanceof Error ? error.message : 'Unable to load employee.'}</Alert>
      </Stack>
    );
  }

  return (
    <Stack spacing={3}>
      <Button startIcon={<ArrowBackIcon />} variant="text" onClick={() => navigate(-1)} sx={{ alignSelf: 'flex-start' }}>
        Back
      </Button>

      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2}>
        <Box>
          <Typography variant="h4">{isCreateMode ? 'New Employee' : `${data?.firstName ?? ''} ${data?.lastName ?? ''}`.trim()}</Typography>
          <Typography color="text.secondary">
            {isCreateMode ? 'Create a new employee record.' : 'Review employee information and profile details.'}
          </Typography>
        </Box>
        {!isCreateMode && isAdmin && !isEditing ? <Button onClick={() => setIsEditing(true)}>Edit</Button> : null}
      </Stack>

      {saveError ? <Alert severity="error">{saveError}</Alert> : null}

      <Card variant="outlined">
        <CardContent>
          {isEditing ? (
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="Employee Number"
                  value={formValues.employeeNumber}
                  onChange={(event) => handleChange('employeeNumber', event.target.value)}
                  error={Boolean(fieldErrors.employeeNumber)}
                  helperText={fieldErrors.employeeNumber}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="Email"
                  value={formValues.email}
                  onChange={(event) => handleChange('email', event.target.value)}
                  error={Boolean(fieldErrors.email)}
                  helperText={fieldErrors.email}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="First Name"
                  value={formValues.firstName}
                  onChange={(event) => handleChange('firstName', event.target.value)}
                  error={Boolean(fieldErrors.firstName)}
                  helperText={fieldErrors.firstName}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="Last Name"
                  value={formValues.lastName}
                  onChange={(event) => handleChange('lastName', event.target.value)}
                  error={Boolean(fieldErrors.lastName)}
                  helperText={fieldErrors.lastName}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField fullWidth label="Job Title" value={formValues.jobTitle} onChange={(event) => handleChange('jobTitle', event.target.value)} />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField fullWidth label="Job Profile" value={formValues.jobProfile} onChange={(event) => handleChange('jobProfile', event.target.value)} />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField fullWidth label="Organization Unit" value={formValues.organizationUnit} onChange={(event) => handleChange('organizationUnit', event.target.value)} />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField fullWidth label="Location" value={formValues.location} onChange={(event) => handleChange('location', event.target.value)} />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField fullWidth label="Manager ID" value={formValues.managerId} onChange={(event) => handleChange('managerId', event.target.value)} />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  select
                  fullWidth
                  label="Employment Status"
                  value={formValues.employmentStatus}
                  onChange={(event) => handleChange('employmentStatus', event.target.value as EmploymentStatus)}
                >
                  {EMPLOYMENT_STATUS_OPTIONS.map((status) => (
                    <MenuItem key={status} value={status}>
                      {formatEmploymentStatus(status)}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>
          ) : (
            <Grid container spacing={2}>
              {details.map((item) => (
                <Grid item xs={12} md={6} key={item.label}>
                  <Typography variant="subtitle2" color="text.secondary">
                    {item.label}
                  </Typography>
                  <Typography>{item.value || '—'}</Typography>
                </Grid>
              ))}
            </Grid>
          )}
        </CardContent>
      </Card>

      {isEditing ? (
        <Stack direction="row" spacing={2} justifyContent="flex-end">
          <Button variant="outlined" onClick={handleCancel} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save'}
          </Button>
        </Stack>
      ) : null}

      {!isCreateMode && (
        <Card variant="outlined">
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Org Assignments
            </Typography>
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
              Horizontal (delivery structure)
            </Typography>
            <Table size="small" sx={{ mb: 2 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Node</TableCell>
                  <TableCell>Start</TableCell>
                  <TableCell>End</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {horizontalAssignments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3}>No horizontal assignments</TableCell>
                  </TableRow>
                ) : (
                  horizontalAssignments.map((assignment) => (
                    <TableRow key={assignment.id}>
                      <TableCell>{assignment.horizontalNodeName}</TableCell>
                      <TableCell>{assignment.startDate}</TableCell>
                      <TableCell>{assignment.endDate ?? '—'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
              Vertical (market sector)
            </Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Sector</TableCell>
                  <TableCell>Sub-industry</TableCell>
                  <TableCell>Start</TableCell>
                  <TableCell>End</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {verticalAssignments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4}>No vertical assignments</TableCell>
                  </TableRow>
                ) : (
                  verticalAssignments.map((assignment) => (
                    <TableRow key={assignment.id}>
                      <TableCell>{assignment.verticalN1}</TableCell>
                      <TableCell>{assignment.verticalN2 ?? '—'}</TableCell>
                      <TableCell>{assignment.startDate}</TableCell>
                      <TableCell>{assignment.endDate ?? '—'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {!isCreateMode && (
        <Card variant="outlined">
          <CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h6">Project Allocations</Typography>
              {canWriteAllocation ? <Button onClick={() => setAllocationCreateOpen(true)}>Add Allocation</Button> : null}
            </Stack>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Project</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>%</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Dates</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {allocations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6}>No project allocations</TableCell>
                  </TableRow>
                ) : (
                  allocations.map((allocation) => (
                    <TableRow key={allocation.id}>
                      <TableCell>{allocation.projectName}</TableCell>
                      <TableCell>{allocation.roleName ?? '—'}</TableCell>
                      <TableCell>{allocation.allocationPct}%</TableCell>
                      <TableCell>
                        <StatusChip status={allocation.lifecycleStatus} />
                      </TableCell>
                      <TableCell>
                        {allocation.startDate} → {allocation.endDate ?? allocation.expectedEndDate ?? 'open'}
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1}>
                          <Button size="small" onClick={() => setHistoryAllocationId(allocation.id)}>
                            History
                          </Button>
                          <Button size="small" onClick={() => setSkillsTarget(allocation)}>
                            Skills
                          </Button>
                          {canSubmitWorkflow && allocation.lifecycleStatus === 'ACTIVE' ? (
                            <Button size="small" onClick={() => setWorkflowTarget(allocation)}>
                              Request change
                            </Button>
                          ) : null}
                          {canWriteAllocation && allocation.lifecycleStatus !== 'TERMINATED' ? (
                            <Button size="small" color="warning" onClick={() => setEndTarget(allocation)}>
                              End
                            </Button>
                          ) : null}
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card variant="outlined">
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Skill Profile
          </Typography>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Skill</TableCell>
                <TableCell>Level</TableCell>
                <TableCell>Validation Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {skills.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3}>No skills data available</TableCell>
                </TableRow>
              ) : (
                skills.map((skill) => (
                  <TableRow key={skill.id}>
                    <TableCell>{skill.skillName}</TableCell>
                    <TableCell>
                      <SkillLevelBadge level={skill.selfAssessedLevel} />
                    </TableCell>
                    <TableCell>
                      <StatusChip status={skill.validationStatus} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <AllocationCreateDialog
        open={allocationCreateOpen}
        onClose={() => setAllocationCreateOpen(false)}
        defaultEmployeeId={isCreateMode ? undefined : id}
      />
      <AllocationEndDialog open={Boolean(endTarget)} allocation={endTarget} onClose={() => setEndTarget(null)} />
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
      <SubmitWorkflowDialog
        open={Boolean(workflowTarget)}
        allocation={workflowTarget}
        onClose={() => setWorkflowTarget(null)}
      />
    </Stack>
  );
};

export default EmployeeDetailPage;
