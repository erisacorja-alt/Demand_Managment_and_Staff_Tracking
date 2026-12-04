package it.eng.wsm.skillmatrix.dto.response;

import it.eng.wsm.skillmatrix.enums.ValidationRequestStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ValidationRequestResponseDto(
        UUID id,
        UUID employeeId,
        String employeeName,
        UUID submittedById,
        UUID reviewedById,
        ValidationRequestStatus status,
        Instant submittedAt,
        Instant reviewedAt,
        Instant createdAt,
        int itemCount,
        List<ValidationRequestItemResponseDto> items
) {
}

