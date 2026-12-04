package it.eng.wsm.skillmatrix.exception;

import java.time.Instant;
import java.util.List;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ApiErrorResponse {

    private Instant timestamp;
    private int status;
    private String error;
    private String message;
    private String path;
    @Builder.Default
    private List<FieldError> fieldErrors = List.of();

    public record FieldError(String field, String message) {
    }
}
