package it.eng.wsm.skillmatrix.workforce.dto.request;

import it.eng.wsm.skillmatrix.workforce.enums.StaffingCandidateOutcome;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class StaffingCandidateOutcomeRequestDto {

    @NotNull
    private StaffingCandidateOutcome outcome;

    @Size(max = 2000)
    private String note;
}
