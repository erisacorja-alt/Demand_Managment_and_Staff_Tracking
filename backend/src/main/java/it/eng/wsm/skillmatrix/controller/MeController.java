package it.eng.wsm.skillmatrix.controller;

import it.eng.wsm.skillmatrix.dto.request.EmployeeSkillRequestDto;
import it.eng.wsm.skillmatrix.dto.request.SubmitValidationRequestDto;
import it.eng.wsm.skillmatrix.dto.response.EmployeeResponseDto;
import it.eng.wsm.skillmatrix.dto.response.EmployeeSkillResponseDto;
import it.eng.wsm.skillmatrix.dto.response.ValidationRequestResponseDto;
import it.eng.wsm.skillmatrix.service.EmployeeService;
import it.eng.wsm.skillmatrix.service.EmployeeSkillService;
import it.eng.wsm.skillmatrix.service.ValidationRequestService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/me")
@RequiredArgsConstructor
public class MeController {

    private final EmployeeService employeeService;
    private final EmployeeSkillService employeeSkillService;
    private final ValidationRequestService validationRequestService;

    @GetMapping("/employee-profile")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<EmployeeResponseDto> getOwnProfile() {
        return ResponseEntity.ok(employeeService.findOwnProfile());
    }

    @GetMapping("/skills")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<EmployeeSkillResponseDto>> getMySkills() {
        return ResponseEntity.ok(employeeSkillService.getMySkills());
    }

    @PostMapping("/skills")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<EmployeeSkillResponseDto> addSkill(@Valid @RequestBody EmployeeSkillRequestDto dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(employeeSkillService.addSkill(dto));
    }

    @PutMapping("/skills/{employeeSkillId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<EmployeeSkillResponseDto> updateSkill(
            @PathVariable UUID employeeSkillId,
            @Valid @RequestBody EmployeeSkillRequestDto dto) {
        return ResponseEntity.ok(employeeSkillService.updateSkill(employeeSkillId, dto));
    }

    @DeleteMapping("/skills/{employeeSkillId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Void> deleteSkill(@PathVariable UUID employeeSkillId) {
        employeeSkillService.deleteSkill(employeeSkillId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/skills/submit-validation")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ValidationRequestResponseDto> submitForValidation(
            @Valid @RequestBody SubmitValidationRequestDto dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(validationRequestService.submitForValidation(dto));
    }
}

