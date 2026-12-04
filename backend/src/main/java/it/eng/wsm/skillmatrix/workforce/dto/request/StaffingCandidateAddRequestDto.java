package it.eng.wsm.skillmatrix.workforce.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import lombok.Data;

@Data
public class StaffingCandidateAddRequestDto {

    @NotNull
    private UUID employeeId;

    @Size(max = 2000)
    private String exceptionNote;
}
