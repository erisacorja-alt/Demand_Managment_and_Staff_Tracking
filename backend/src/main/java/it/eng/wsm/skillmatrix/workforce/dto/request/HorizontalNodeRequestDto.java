package it.eng.wsm.skillmatrix.workforce.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import lombok.Data;

@Data
public class HorizontalNodeRequestDto {

    private UUID parentId;

    @NotNull
    private Short level;

    @NotBlank
    private String name;

    private String code;
    private Boolean active;
}
