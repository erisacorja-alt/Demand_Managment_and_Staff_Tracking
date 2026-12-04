package it.eng.wsm.skillmatrix.workforce.dto.response;

import it.eng.wsm.skillmatrix.workforce.enums.StaffingCandidateOutcome;
import java.time.Instant;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StaffingCandidateHistoryResponseDto {

    private UUID id;
    private UUID candidateId;
    private String employeeName;
    private StaffingCandidateOutcome previousOutcome;
    private StaffingCandidateOutcome newOutcome;
    private String note;
    private String changedByName;
    private Instant changedAt;
}
