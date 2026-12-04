import { Chip, Stack, Typography } from '@mui/material';
import type { SkillMatchItem } from '../../types/staffing.types';

interface SkillMatchChipsProps {
  matchedSkills: SkillMatchItem[];
  missingSkills: SkillMatchItem[];
  belowLevelSkills: SkillMatchItem[];
}

const SkillMatchChips = ({ matchedSkills, missingSkills, belowLevelSkills }: SkillMatchChipsProps): JSX.Element => {
  if (matchedSkills.length + missingSkills.length + belowLevelSkills.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No skill details available.
      </Typography>
    );
  }

  return (
    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap aria-label="Skill match details">
      {matchedSkills.map((skill) => (
        <Chip
          key={`matched-${skill.skillId}`}
          size="small"
          color="success"
          variant="outlined"
          label={`Matched: ${skill.skillName} L${skill.validatedLevel ?? skill.requiredLevel}`}
        />
      ))}
      {belowLevelSkills.map((skill) => (
        <Chip
          key={`below-${skill.skillId}`}
          size="small"
          color="warning"
          variant="outlined"
          label={`Below level: ${skill.skillName} L${skill.validatedLevel ?? '?'} (needs L${skill.requiredLevel})`}
        />
      ))}
      {missingSkills.map((skill) => (
        <Chip
          key={`missing-${skill.skillId}`}
          size="small"
          color="error"
          variant="outlined"
          label={`Missing: ${skill.skillName} (needs L${skill.requiredLevel}${skill.mandatory ? ', mandatory' : ''})`}
        />
      ))}
    </Stack>
  );
};

export default SkillMatchChips;
