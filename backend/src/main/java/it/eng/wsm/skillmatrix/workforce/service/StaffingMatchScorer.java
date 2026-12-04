package it.eng.wsm.skillmatrix.workforce.service;

import it.eng.wsm.skillmatrix.workforce.dto.response.SkillMatchItemDto;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Pure, side-effect-free scoring of one employee against the requested skills of a staffing request.
 * Binary level match: a skill scores its weight only when the validated level reaches the required level.
 */
public final class StaffingMatchScorer {

    private StaffingMatchScorer() {
    }

    public record RequestedSkill(UUID skillId, String skillName, int requiredLevel, boolean mandatory, int weight) {
    }

    public record Result(
            BigDecimal matchPercentage,
            boolean recommended,
            boolean missingMandatory,
            List<SkillMatchItemDto> matchedSkills,
            List<SkillMatchItemDto> missingSkills,
            List<SkillMatchItemDto> belowLevelSkills) {
    }

    /**
     * @param validatedLevels validated (VALIDATED, active-skill) level per skill id; absent means no validated level
     * @param thresholdPct    minimum percentage (inclusive, compared on the rounded value) to be recommended
     */
    public static Result score(List<RequestedSkill> requested, Map<UUID, Integer> validatedLevels, int thresholdPct) {
        List<SkillMatchItemDto> matched = new ArrayList<>();
        List<SkillMatchItemDto> missing = new ArrayList<>();
        List<SkillMatchItemDto> belowLevel = new ArrayList<>();
        long totalPoints = 0;
        long matchedPoints = 0;
        boolean missingMandatory = false;

        for (RequestedSkill skill : requested) {
            totalPoints += skill.weight();
            Integer level = validatedLevels.get(skill.skillId());
            SkillMatchItemDto item = SkillMatchItemDto.builder()
                    .skillId(skill.skillId())
                    .skillName(skill.skillName())
                    .requiredLevel(skill.requiredLevel())
                    .mandatory(skill.mandatory())
                    .validatedLevel(level)
                    .build();
            if (level != null && level >= skill.requiredLevel()) {
                matchedPoints += skill.weight();
                matched.add(item);
            } else {
                if (level == null) {
                    missing.add(item);
                } else {
                    belowLevel.add(item);
                }
                if (skill.mandatory()) {
                    missingMandatory = true;
                }
            }
        }

        BigDecimal percentage = totalPoints == 0
                ? BigDecimal.ZERO.setScale(2)
                : BigDecimal.valueOf(matchedPoints * 100)
                        .divide(BigDecimal.valueOf(totalPoints), 2, RoundingMode.HALF_UP);
        boolean recommended = !missingMandatory && percentage.compareTo(BigDecimal.valueOf(thresholdPct)) >= 0;
        return new Result(percentage, recommended, missingMandatory, matched, missing, belowLevel);
    }
}
