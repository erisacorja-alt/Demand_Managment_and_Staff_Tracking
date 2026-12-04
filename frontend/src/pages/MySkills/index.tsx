import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Divider,
  Grid,
  Paper,
  Stack,
  Typography
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import { alpha, useTheme } from '@mui/material/styles';
import { useSearchParams } from 'react-router-dom';
import { ConfirmDialog, DataTable, SkillLevelBadge, SkillPickerDialog, StatusChip } from '../../components';
import type { DataTableColumn } from '../../components';
import {
  useAddMySkill,
  useDeleteMySkill,
  useMySkills,
  useSubmitValidation,
  useUpdateMySkill
} from '@features/employeeSkill/employeeSkillApi';
import { useExportSkillMatrix } from '@features/export/exportApi';
import { useToast } from '../../lib/ToastProvider';
import { ValidationStatus } from '../../types/enums';
import type { EmployeeSkill, EmployeeSkillRequest } from '../../types/employeeSkill.types';

const formatLabel = (value: string): string =>
  value
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');

// Status tiles shown in the KPI strip — order matters for visual grouping
const STATUS_ORDER: ValidationStatus[] = [
  ValidationStatus.DRAFT,
  ValidationStatus.SUBMITTED,
  ValidationStatus.VALIDATED,
  ValidationStatus.REJECTED,
  ValidationStatus.NEEDS_CLARIFICATION,
  ValidationStatus.ARCHIVED
];

const MySkillsPage = (): JSX.Element => {
  const theme = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: skills = [], isLoading, error } = useMySkills();
  const { showToast } = useToast();
  const addSkill = useAddMySkill();
  const updateSkill = useUpdateMySkill();
  const deleteSkill = useDeleteMySkill();
  const submitValidation = useSubmitValidation();
  const exportSkillMatrix = useExportSkillMatrix();

  const activeCategory = searchParams.get('category') ?? '';
  const activeStatus = (searchParams.get('status') ?? '') as ValidationStatus | '';

  const [pickerOpen, setPickerOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<EmployeeSkill | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Status KPI counts (only statuses that actually exist in user's skills)
  const statusCounts = useMemo(() => {
    const map = new Map<ValidationStatus, number>();
    skills.forEach((s) => map.set(s.validationStatus, (map.get(s.validationStatus) ?? 0) + 1));
    return STATUS_ORDER.filter((s) => map.has(s)).map((s) => ({ status: s, count: map.get(s)! }));
  }, [skills]);

  // Category chips (alphabetically sorted)
  const categoryStats = useMemo(() => {
    const map = new Map<string, number>();
    skills.forEach((s) => map.set(s.categoryName, (map.get(s.categoryName) ?? 0) + 1));
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [skills]);

  const filteredSkills = useMemo(
    () =>
      skills.filter(
        (s) =>
          (!activeCategory || s.categoryName === activeCategory) &&
          (!activeStatus || s.validationStatus === activeStatus)
      ),
    [skills, activeCategory, activeStatus]
  );

  const existingSkillIds = useMemo(() => skills.map((s) => s.skillId), [skills]);
  const draftIds = useMemo(
    () => skills.filter((s) => s.validationStatus === ValidationStatus.DRAFT).map((s) => s.id),
    [skills]
  );

  useEffect(() => {
    setSelectedIds((current) => current.filter((id) => draftIds.includes(id)));
  }, [draftIds]);

  const setFilter = (key: 'category' | 'status', value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };

  const clearFilters = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('category');
    next.delete('status');
    setSearchParams(next);
  };

  const hasActiveFilters = Boolean(activeCategory || activeStatus);

  const closePickerDialog = () => {
    setPickerOpen(false);
    setEditingSkill(null);
  };

  const handleAdd = async (payload: EmployeeSkillRequest) => {
    try {
      if (editingSkill) {
        await updateSkill.mutateAsync({ id: editingSkill.id, payload });
        showToast('Skill updated successfully');
      } else {
        await addSkill.mutateAsync(payload);
        showToast('Skill added successfully');
      }
      closePickerDialog();
    } catch {
      showToast(editingSkill ? 'Failed to update skill' : 'Failed to add skill', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteSkill.mutateAsync(deleteId);
      showToast('Skill removed');
      setSelectedIds((current) => current.filter((id) => id !== deleteId));
    } catch {
      showToast('Failed to remove skill', 'error');
    } finally {
      setDeleteId(null);
    }
  };

  const handleSubmit = async () => {
    const draftSelectedIds = selectedIds.filter((id) => draftIds.includes(id));
    if (draftSelectedIds.length === 0) return;
    try {
      await submitValidation.mutateAsync({ employeeSkillIds: draftSelectedIds });
      showToast('Skills submitted for validation');
      setSelectedIds([]);
    } catch {
      showToast('Failed to submit', 'error');
    }
  };

  const columns: DataTableColumn<EmployeeSkill>[] = [
    { key: 'skillName', label: 'Skill Name' },
    { key: 'categoryName', label: 'Category' },
    {
      key: 'selfAssessedLevel',
      label: 'Self-Assessed Level',
      render: (row) => <SkillLevelBadge level={row.selfAssessedLevel} />
    },
    {
      key: 'managerValidatedLevel',
      label: 'Validated Level',
      render: (row) => (row.managerValidatedLevel ? <SkillLevelBadge level={row.managerValidatedLevel} /> : '—')
    },
    {
      key: 'validationStatus',
      label: 'Status',
      render: (row) => <StatusChip status={row.validationStatus} />
    },
    {
      key: 'yearsOfExperience',
      label: 'Years Exp',
      render: (row) => row.yearsOfExperience ?? '—'
    },
    {
      key: 'lastUsedDate',
      label: 'Last Used',
      render: (row) => row.lastUsedDate ?? '—'
    },
    {
      key: 'managerComment',
      label: 'Manager Feedback',
      render: (row) => row.managerComment ?? '—'
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) =>
        row.validationStatus === ValidationStatus.DRAFT ? (
          <Stack direction="row" spacing={1}>
            <Button size="small" onClick={() => { setEditingSkill(row); setPickerOpen(true); }}>
              Edit
            </Button>
            <Button size="small" color="error" onClick={() => setDeleteId(row.id)}>
              Remove
            </Button>
          </Stack>
        ) : null
    }
  ];

  const draftSelectedIds = selectedIds.filter((id) => draftIds.includes(id));
  const isDialogLoading = addSkill.isPending || updateSkill.isPending;

  // Shared selected-card style (functional state indicator, not decorative)
  const selectedCardSx = {
    backgroundColor: alpha(theme.palette.secondary.main, 0.06),
    boxShadow: `inset 0 0 0 2px ${theme.palette.secondary.main}`
  };

  return (
    <Stack spacing={3}>
      {/* ── Page header ─────────────────────────────────────── */}
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'flex-start' }} spacing={2}>
        <Box>
          <Typography variant="h4">My Skills</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Manage your self-assessed skills and submit drafts for validation.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} flexShrink={0}>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            disabled={exportSkillMatrix.isPending}
            onClick={() => exportSkillMatrix.mutate()}
          >
            Export
          </Button>
          <Button
            variant="outlined"
            onClick={handleSubmit}
            disabled={draftSelectedIds.length === 0 || submitValidation.isPending}
          >
            {draftSelectedIds.length > 0
              ? `Submit ${draftSelectedIds.length} for Validation`
              : 'Submit for Validation'}
          </Button>
          <Button onClick={() => { setEditingSkill(null); setPickerOpen(true); }}>
            Add Skill
          </Button>
        </Stack>
      </Stack>

      {/* ── Status KPI strip ────────────────────────────────── */}
      {statusCounts.length > 0 && (
        <Box>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1.5 }}>
            Skills by Status
          </Typography>
          <Grid container spacing={2}>
            {/* "All" tile */}
            <Grid item xs={6} sm={4} md={2}>
              <Card
                elevation={0}
                sx={{
                  height: 96,
                  ...(activeStatus === '' && activeCategory === '' ? selectedCardSx : {})
                }}
              >
                <CardActionArea
                  sx={{ height: '100%', cursor: 'pointer' }}
                  onClick={clearFilters}
                >
                  <CardContent sx={{ p: '12px 16px !important' }}>
                    <Typography variant="h4" fontWeight={700} color="secondary.main" lineHeight={1}>
                      {skills.length}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                      All Skills
                    </Typography>
                  </CardContent>
                </CardActionArea>
              </Card>
            </Grid>

            {statusCounts.map(({ status, count }) => {
              const isActive = activeStatus === status;
              return (
                <Grid item xs={6} sm={4} md={2} key={status}>
                  <Card
                    elevation={0}
                    sx={{ height: 96, ...(isActive ? selectedCardSx : {}) }}
                  >
                    <CardActionArea
                      sx={{ height: '100%', cursor: 'pointer' }}
                      onClick={() => setFilter('status', isActive ? '' : status)}
                    >
                      <CardContent sx={{ p: '12px 16px !important' }}>
                        <Typography variant="h4" fontWeight={700} color="secondary.main" lineHeight={1}>
                          {count}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                          {formatLabel(status)}
                        </Typography>
                      </CardContent>
                    </CardActionArea>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        </Box>
      )}

      {/* ── Category filter chips + Table in one container ─── */}
      <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
        {categoryStats.length > 0 && (
          <>
            <Box sx={{ px: 2, py: 1.5 }}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" rowGap={1}>
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                  sx={{ flexShrink: 0, mr: 0.5 }}
                >
                  Category
                </Typography>

                <Chip
                  label={`All · ${skills.length}`}
                  size="small"
                  variant={activeCategory === '' ? 'filled' : 'outlined'}
                  color={activeCategory === '' ? 'secondary' : 'default'}
                  onClick={() => setFilter('category', '')}
                  sx={{ cursor: 'pointer' }}
                />

                {categoryStats.map(({ name, count }) => {
                  const isActive = activeCategory === name;
                  return (
                    <Chip
                      key={name}
                      label={`${name} · ${count}`}
                      size="small"
                      variant={isActive ? 'filled' : 'outlined'}
                      color={isActive ? 'secondary' : 'default'}
                      onClick={() => setFilter('category', isActive ? '' : name)}
                      sx={{ cursor: 'pointer' }}
                    />
                  );
                })}

                {hasActiveFilters && (
                  <Button
                    size="small"
                    variant="text"
                    onClick={clearFilters}
                    sx={{ ml: 'auto', color: 'text.secondary', fontWeight: 400, minWidth: 0 }}
                  >
                    Clear filters
                  </Button>
                )}
              </Stack>
            </Box>
            <Divider />
          </>
        )}

        <DataTable<EmployeeSkill>
          columns={columns}
          rows={filteredSkills}
          loading={isLoading}
          error={error instanceof Error ? error.message : null}
          emptyMessage={
            hasActiveFilters
              ? 'No skills match the selected filters.'
              : 'No skills yet. Add your first skill to get started.'
          }
          selectable
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          isRowSelectable={(row) => row.validationStatus === ValidationStatus.DRAFT}
        />
      </Paper>

      {/* ── Dialogs ─────────────────────────────────────────── */}
      <SkillPickerDialog
        open={pickerOpen}
        onClose={closePickerDialog}
        onConfirm={handleAdd}
        existingSkillIds={
          editingSkill
            ? existingSkillIds.filter((id) => id !== editingSkill.skillId)
            : existingSkillIds
        }
        loading={isDialogLoading}
        title={editingSkill ? 'Edit Skill' : 'Add Skill'}
        confirmLabel={editingSkill ? 'Save' : 'Add'}
        disableSkillSelection={Boolean(editingSkill)}
        initialValue={
          editingSkill
            ? {
                skillId: editingSkill.skillId,
                skillName: editingSkill.skillName,
                selfAssessedLevel: editingSkill.selfAssessedLevel,
                yearsOfExperience: editingSkill.yearsOfExperience,
                lastUsedDate: editingSkill.lastUsedDate,
                employeeComment: editingSkill.employeeComment
              }
            : undefined
        }
      />

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Remove Skill"
        message="Are you sure you want to remove this skill from your profile?"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
        loading={deleteSkill.isPending}
        confirmLabel="Remove"
      />
    </Stack>
  );
};

export default MySkillsPage;
