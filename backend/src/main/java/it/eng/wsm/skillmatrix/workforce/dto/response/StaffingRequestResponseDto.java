package it.eng.wsm.skillmatrix.workforce.dto.response;

import it.eng.wsm.skillmatrix.workforce.enums.StaffingFillState;
import it.eng.wsm.skillmatrix.workforce.enums.StaffingRequestStatus;
import java.time.Instant;
import java.time.LocalDate;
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
public class StaffingRequestResponseDto {

    private UUID id;
    private UUID projectId;
    private String projectName;
    private String projectCode;
    private String requestedRole;
    private Integer numberOfResources;
    private Integer allocationPct;
    private String seniorityNeeded;
    private String rangeCode;
    private LocalDate startDate;
    private LocalDate endDate;
    private StaffingRequestStatus status;
    private String notes;
    private Instant filledAt;
    private String cancelReason;
    private Instant cancelledAt;
    private long acceptedCount;
    private long remainingCount;
    private StaffingFillState fillState;
    private long candidateCount;
    private List<StaffingRequestSkillResponseDto> skills;
    private Instant createdAt;
    private Instant updatedAt;
}
