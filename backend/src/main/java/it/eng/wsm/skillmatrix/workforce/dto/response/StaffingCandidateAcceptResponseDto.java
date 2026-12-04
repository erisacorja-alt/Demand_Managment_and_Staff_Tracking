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
public class StaffingCandidateAcceptResponseDto {

    private StaffingCandidateResponseDto candidate;
    private StaffingRequestResponseDto request;
    private UUID allocationId;
}
