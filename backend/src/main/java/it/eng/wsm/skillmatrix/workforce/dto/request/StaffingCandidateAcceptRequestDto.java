package it.eng.wsm.skillmatrix.workforce.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import lombok.Data;

/** Every field is optional; omitted values default from the staffing request. */
@Data
public class StaffingCandidateAcceptRequestDto {

    @Min(1)
    @Max(100)
    private Integer allocationPct;

    private LocalDate startDate;

    private LocalDate endDate;

    @Size(max = 200)
    private String roleName;

    @Size(max = 2000)
    private String comment;

    private boolean override;

    @Size(max = 2000)
    private String reason;
}
