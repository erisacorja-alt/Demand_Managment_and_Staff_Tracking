package it.eng.wsm.skillmatrix.workforce.dto.response;

import it.eng.wsm.skillmatrix.workforce.enums.StaffingCandidateOutcome;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StaffingCandidateResponseDto {

    private UUID id;
    private UUID requestId;
    private UUID employeeId;
    private String employeeNumber;
    private String employeeName;
    private StaffingCandidateOutcome outcome;
    private BigDecimal matchPercentage;
    private boolean recommended;
    private int availabilityPct;
    private List<SkillMatchItemDto> matchedSkills;
    private List<SkillMatchItemDto> missingSkills;
    private List<SkillMatchItemDto> belowLevelSkills;
    private boolean missingMandatory;
    private String exceptionNote;
    private String outcomeNote;
    private Instant outcomeChangedAt;
    private UUID allocationId;
    private UUID projectId;
    private Instant createdAt;
    private Instant updatedAt;
}
