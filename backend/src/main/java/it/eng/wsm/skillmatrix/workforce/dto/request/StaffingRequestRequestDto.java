package it.eng.wsm.skillmatrix.workforce.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.Data;

@Data
public class StaffingRequestRequestDto {

    @NotNull
    private UUID projectId;

    @NotBlank
    @Size(max = 200)
    private String requestedRole;

    @NotNull
    @Min(1)
    private Integer numberOfResources;

    @NotNull
    @Min(1)
    @Max(100)
    private Integer allocationPct;

    @Size(max = 100)
    private String seniorityNeeded;

    @Size(max = 100)
    private String rangeCode;

    @NotNull
    private LocalDate startDate;

    private LocalDate endDate;

    @Size(max = 4000)
    private String notes;

    @NotEmpty
    @Valid
    private List<@NotNull StaffingRequestSkillRequestDto> skills;
}
