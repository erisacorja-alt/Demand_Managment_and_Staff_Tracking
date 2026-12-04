package it.eng.wsm.skillmatrix.workforce.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StaffingRequestSummaryResponseDto {

    private long openCount;
    private long inProgressCount;
    private long partiallyFilledCount;
    private long filledCount;
    private long cancelledCount;
    private long openHeadcountGap;
    private long startingSoonUnstaffedCount;
}
