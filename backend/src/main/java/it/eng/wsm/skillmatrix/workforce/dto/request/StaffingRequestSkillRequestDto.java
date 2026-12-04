package it.eng.wsm.skillmatrix.workforce.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import lombok.Data;

@Data
public class StaffingRequestSkillRequestDto {

    @NotNull
    private UUID skillId;

    @NotNull
    @Min(1)
    @Max(5)
    private Integer requiredLevel;

    @NotNull
    private Boolean mandatory;
}
