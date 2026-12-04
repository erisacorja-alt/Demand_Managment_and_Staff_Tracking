package it.eng.wsm.skillmatrix.workforce.controller;

import it.eng.wsm.skillmatrix.workforce.dto.request.StaffingCancelRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.request.StaffingRequestRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingRequestResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingRequestSummaryResponseDto;
import it.eng.wsm.skillmatrix.workforce.enums.StaffingFillState;
import it.eng.wsm.skillmatrix.workforce.enums.StaffingRequestStatus;
import it.eng.wsm.skillmatrix.workforce.service.StaffingRequestService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/staffing-requests")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN','PMO')")
public class StaffingRequestController {

    private final StaffingRequestService staffingRequestService;

    @GetMapping
    public ResponseEntity<Page<StaffingRequestResponseDto>> findAll(
            @RequestParam(required = false) StaffingRequestStatus status,
            @RequestParam(required = false) UUID projectId,
            @RequestParam(required = false) StaffingFillState fillState,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startTo,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(
                staffingRequestService.findAll(status, projectId, fillState, search, startFrom, startTo, pageable));
    }

    @GetMapping("/summary")
    public ResponseEntity<StaffingRequestSummaryResponseDto> summary() {
        return ResponseEntity.ok(staffingRequestService.summary());
    }

    @GetMapping("/{id}")
    public ResponseEntity<StaffingRequestResponseDto> findById(@PathVariable UUID id) {
        return ResponseEntity.ok(staffingRequestService.findById(id));
    }

    @PostMapping
    public ResponseEntity<StaffingRequestResponseDto> create(@Valid @RequestBody StaffingRequestRequestDto dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(staffingRequestService.create(dto));
    }

    @PutMapping("/{id}")
    public ResponseEntity<StaffingRequestResponseDto> update(
            @PathVariable UUID id,
            @Valid @RequestBody StaffingRequestRequestDto dto) {
        return ResponseEntity.ok(staffingRequestService.update(id, dto));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<StaffingRequestResponseDto> cancel(
            @PathVariable UUID id,
            @Valid @RequestBody StaffingCancelRequestDto dto) {
        return ResponseEntity.ok(staffingRequestService.cancel(id, dto));
    }
}
