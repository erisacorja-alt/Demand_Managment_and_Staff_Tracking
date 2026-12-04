import { useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormHelperText,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import { useSkills } from '@features/skill/skillApi';
import { SkillStatus } from '../../types/enums';

export interface RequestSkillRow {
  skillId: string;
  skillName: string;
  requiredLevel: number;
  mandatory: boolean;
}

interface RequestSkillsEditorProps {
  value: RequestSkillRow[];
  onChange: (rows: RequestSkillRow[]) => void;
  error?: string;
  disabled?: boolean;
}

const LEVELS = [
  { value: 1, label: '1 — Beginner' },
  { value: 2, label: '2 — Intermediate' },
  { value: 3, label: '3 — Experienced' },
  { value: 4, label: '4 — Advanced' },
  { value: 5, label: '5 — Master' }
];

const DEFAULT_LEVEL = 3;

const RequestSkillsEditor = ({ value, onChange, error, disabled = false }: RequestSkillsEditorProps): JSX.Element => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const { data: skillsPage } = useSkills({
    search: search || undefined,
    status: SkillStatus.ACTIVE,
    size: 100
  });
  const skills = skillsPage?.content ?? [];
  const selectedIds = value.map((row) => row.skillId);

  const updateRow = (skillId: string, patch: Partial<RequestSkillRow>) =>
    onChange(value.map((row) => (row.skillId === skillId ? { ...row, ...patch } : row)));

  const addSkill = (skillId: string, skillName: string) => {
    if (selectedIds.includes(skillId)) {
      return;
    }
    onChange([...value, { skillId, skillName, requiredLevel: DEFAULT_LEVEL, mandatory: false }]);
  };

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
        <Typography variant="h6" component="h2">
          Required skills
        </Typography>
        <Button startIcon={<AddIcon />} onClick={() => setPickerOpen(true)} disabled={disabled}>
          Add skill
        </Button>
      </Stack>

      {value.length === 0 ? (
        <Typography color={error ? 'error' : 'text.secondary'} variant="body2">
          No skills added yet. Add at least one required skill.
        </Typography>
      ) : null}

      <Stack spacing={1}>
        {value.map((row) => (
          <Paper
            key={row.skillId}
            variant="outlined"
            role="group"
            aria-label={`Skill ${row.skillName}`}
            sx={{ p: 1.5 }}
          >
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
              <Typography sx={{ flex: 1, fontWeight: 500 }}>{row.skillName}</Typography>
              <TextField
                select
                size="small"
                id={`skill-level-${row.skillId}`}
                label={`Level for ${row.skillName}`}
                value={row.requiredLevel}
                onChange={(event) => updateRow(row.skillId, { requiredLevel: Number(event.target.value) })}
                disabled={disabled}
                sx={{ minWidth: 200 }}
              >
                {LEVELS.map((level) => (
                  <MenuItem key={level.value} value={level.value}>
                    {level.label}
                  </MenuItem>
                ))}
              </TextField>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={row.mandatory}
                    onChange={(event) => updateRow(row.skillId, { mandatory: event.target.checked })}
                    disabled={disabled}
                    inputProps={{ 'aria-label': `Mandatory ${row.skillName}` }}
                  />
                }
                label="Mandatory"
              />
              <Chip
                size="small"
                variant="outlined"
                label={`Weight ${row.mandatory ? 2 : 1}`}
                title="Weight is assigned automatically: 2 for mandatory, 1 for preferred"
              />
              <IconButton
                aria-label={`Remove ${row.skillName}`}
                onClick={() => onChange(value.filter((item) => item.skillId !== row.skillId))}
                disabled={disabled}
              >
                <DeleteOutlineIcon />
              </IconButton>
            </Stack>
          </Paper>
        ))}
      </Stack>
      {error ? <FormHelperText error>{error}</FormHelperText> : null}

      <Dialog open={pickerOpen} onClose={() => setPickerOpen(false)} fullWidth maxWidth="sm" fullScreen={fullScreen}>
        <DialogTitle>Add required skill</DialogTitle>
        <DialogContent>
          <TextField
            label="Search skills"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            size="small"
            fullWidth
            sx={{ my: 1 }}
          />
          <List dense sx={{ maxHeight: 320, overflow: 'auto', border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
            {skills.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
                No skills found
              </Typography>
            ) : null}
            {skills.map((skill) => {
              const added = selectedIds.includes(skill.id);
              return (
                <ListItemButton key={skill.id} disabled={added} onClick={() => addSkill(skill.id, skill.name)}>
                  <ListItemText
                    primary={skill.name}
                    secondary={added ? `${skill.categoryName} — already added` : skill.categoryName}
                  />
                </ListItemButton>
              );
            })}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPickerOpen(false)}>Done</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default RequestSkillsEditor;
