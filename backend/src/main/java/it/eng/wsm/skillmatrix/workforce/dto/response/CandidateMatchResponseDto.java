package it.eng.wsm.skillmatrix.workforce.dto.response;

import it.eng.wsm.skillmatrix.workforce.enums.SeniorityMatch;
import java.math.BigDecimal;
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
public class CandidateMatchResponseDto {

    private UUID employeeId;
    private String employeeNumber;
    private String employeeName;
    private String jobTitle;
    private String organizationUnit;
    private BigDecimal matchPercentage;
    private boolean recommended;
    private boolean missingMandatory;
    private List<SkillMatchItemDto> matchedSkills;
    private List<SkillMatchItemDto> missingSkills;
    private List<SkillMatchItemDto> belowLevelSkills;
    private int availabilityPct;
    private int availabilityAtStartPct;
    private boolean fitsRequestedAllocation;
    private SeniorityMatch seniorityMatch;
    private String currentSeniority;
    private boolean alreadyShortlisted;
}
