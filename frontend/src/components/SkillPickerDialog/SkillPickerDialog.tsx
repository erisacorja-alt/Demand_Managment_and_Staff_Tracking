import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import { useSkills, useSkillCategories } from '@features/skill/skillApi';
import type { EmployeeSkillRequest } from '../../types/employeeSkill.types';
import LevelSelect from '../FormFields/LevelSelect';
import DateField from '../FormFields/DateField';
import CommentField from '../FormFields/CommentField';

interface SkillPickerInitialValue {
  skillId: string;
  skillName: string;
  selfAssessedLevel: number;
  yearsOfExperience?: number;
  lastUsedDate?: string;
  employeeComment?: string;
}

interface SkillPickerDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (payload: EmployeeSkillRequest) => void;
  existingSkillIds?: string[];
  loading?: boolean;
  title?: string;
  confirmLabel?: string;
  initialValue?: SkillPickerInitialValue;
  disableSkillSelection?: boolean;
}

interface FormState {
  skillId: string;
  skillName: string;
  level: number | '';
  years: string;
  lastUsedDate: string;
  comment: string;
}

const createFormState = (initialValue?: SkillPickerInitialValue): FormState => ({
  skillId: initialValue?.skillId ?? '',
  skillName: initialValue?.skillName ?? '',
  level: initialValue?.selfAssessedLevel ?? '',
  years: initialValue?.yearsOfExperience !== undefined ? String(initialValue.yearsOfExperience) : '',
  lastUsedDate: initialValue?.lastUsedDate ?? '',
  comment: initialValue?.employeeComment ?? ''
});

const SkillPickerDialog = ({
  open,
  onClose,
  onConfirm,
  existingSkillIds = [],
  loading = false,
  title = 'Add Skill',
  confirmLabel = 'Add',
  initialValue,
  disableSkillSelection = false
}: SkillPickerDialogProps): JSX.Element => {
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [form, setForm] = useState<FormState>(createFormState(initialValue));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});

  useEffect(() => {
    if (!open) {
      return;
    }

    setSearch('');
    setCategoryId('');
    setErrors({});
    setForm(createFormState(initialValue));
  }, [initialValue, open]);

  const { data: skillsPage } = useSkills({ search: search || undefined, categoryId: categoryId || undefined, size: 100 });
  const { data: categories } = useSkillCategories();

  const skills = useMemo(() => skillsPage?.content ?? [], [skillsPage]);

  const handleSelectSkill = (skillId: string, skillName: string) => {
    setForm((current) => ({ ...current, skillId, skillName }));
    setErrors((current) => ({ ...current, skillId: undefined }));
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof FormState, string>> = {};
    if (!form.skillId) {
      nextErrors.skillId = 'Please select a skill';
    }
    if (form.level === '') {
      nextErrors.level = 'Knowledge level is required';
    }

    const years = form.years !== '' ? Number(form.years) : undefined;
    if (years !== undefined && (!Number.isFinite(years) || years < 0)) {
      nextErrors.years = 'Must be greater than or equal to 0';
    }
    if (form.comment.length > 2000) {
      nextErrors.comment = 'Max 2000 characters';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleConfirm = () => {
    if (!validate()) {
      return;
    }

    onConfirm({
      skillId: form.skillId,
      selfAssessedLevel: form.level as number,
      yearsOfExperience: form.years !== '' ? Number(form.years) : undefined,
      lastUsedDate: form.lastUsedDate || undefined,
      employeeComment: form.comment || undefined
    });
  };

  const handleClose = () => {
    setSearch('');
    setCategoryId('');
    setErrors({});
    setForm(createFormState(initialValue));
    onClose();
  };

  const showSelectionList = !disableSkillSelection;

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {showSelectionList ? (
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2, mt: 1 }}>
            <TextField
              label="Search skills"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              size="small"
              sx={{ flex: 1 }}
            />
            <TextField
              select
              label="Category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              size="small"
              sx={{ minWidth: 180 }}
            >
              <MenuItem value="">All categories</MenuItem>
              {(categories ?? []).map((category) => (
                <MenuItem key={category.id} value={category.id}>
                  {category.name}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        ) : null}

        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
          {showSelectionList ? (
            <Box
              sx={{
                flex: 1,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                maxHeight: 320,
                overflow: 'auto'
              }}
            >
              <List dense disablePadding>
                {skills.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
                    No skills found
                  </Typography>
                ) : null}
                {skills.map((skill) => {
                  const isAdded = existingSkillIds.includes(skill.id);
                  const isSelected = form.skillId === skill.id;

                  return (
                    <ListItemButton
                      key={skill.id}
                      selected={isSelected}
                      disabled={isAdded}
                      onClick={() => handleSelectSkill(skill.id, skill.name)}
                    >
                      <ListItemText
                        primary={skill.name}
                        secondary={isAdded ? `${skill.categoryName} — already added` : skill.categoryName}
                      />
                    </ListItemButton>
                  );
                })}
              </List>
            </Box>
          ) : null}

          {form.skillId ? (
            <Box sx={{ flex: 1 }}>
              <Typography variant="subtitle2" gutterBottom>
                Configure: {form.skillName}
              </Typography>
              <Stack spacing={2}>
                <LevelSelect
                  value={form.level}
                  onChange={(value) => setForm((current) => ({ ...current, level: value }))}
                  required
                  error={Boolean(errors.level)}
                  helperText={errors.level}
                />
                <TextField
                  fullWidth
                  label="Years of Experience"
                  type="number"
                  value={form.years}
                  onChange={(event) => setForm((current) => ({ ...current, years: event.target.value }))}
                  inputProps={{ min: 0, step: 0.5 }}
                  error={Boolean(errors.years)}
                  helperText={errors.years}
                />
                <DateField
                  value={form.lastUsedDate}
                  onChange={(value) => setForm((current) => ({ ...current, lastUsedDate: value }))}
                />
                <CommentField
                  value={form.comment}
                  onChange={(value) => setForm((current) => ({ ...current, comment: value }))}
                  label="Your Comment"
                  error={Boolean(errors.comment)}
                  helperText={errors.comment}
                />
              </Stack>
            </Box>
          ) : (
            <Box
              sx={{
                flex: 1,
                minHeight: 220,
                display: 'grid',
                placeItems: 'center',
                border: '1px dashed',
                borderColor: 'divider',
                borderRadius: 1,
                p: 2
              }}
            >
              <Typography color="text.secondary">Select a skill to continue.</Typography>
            </Box>
          )}
        </Box>
        {errors.skillId ? (
          <Typography color="error" variant="caption" sx={{ mt: 1, display: 'block' }}>
            {errors.skillId}
          </Typography>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={loading}>
          Cancel
        </Button>
        <Button onClick={handleConfirm} variant="contained" disabled={loading}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SkillPickerDialog;
