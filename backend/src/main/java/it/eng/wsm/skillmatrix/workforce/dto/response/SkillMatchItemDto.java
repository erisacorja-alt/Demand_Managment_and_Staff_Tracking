package it.eng.wsm.skillmatrix.workforce.dto.response;

import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SkillMatchItemDto {

    private UUID skillId;
    private String skillName;
    private Integer requiredLevel;
    private boolean mandatory;
    /** Null when the employee has no validated level for the skill. */
    private Integer validatedLevel;
}
