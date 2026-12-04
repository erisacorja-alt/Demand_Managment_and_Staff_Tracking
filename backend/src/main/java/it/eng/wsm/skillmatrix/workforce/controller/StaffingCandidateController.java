package it.eng.wsm.skillmatrix.workforce.controller;

import it.eng.wsm.skillmatrix.workforce.dto.request.StaffingCandidateAcceptRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.request.StaffingCandidateAddRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.request.StaffingCandidateOutcomeRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.CandidateMatchResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingCandidateAcceptResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingCandidateHistoryResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingCandidateResponseDto;
import it.eng.wsm.skillmatrix.workforce.service.CandidateMatchingService;
import it.eng.wsm.skillmatrix.workforce.service.StaffingCandidateService;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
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
@RequestMapping("/api/staffing-requests/{requestId}")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN','PMO')")
public class StaffingCandidateController {

    private final CandidateMatchingService candidateMatchingService;
    private final StaffingCandidateService staffingCandidateService;

    @GetMapping("/matches")
    public ResponseEntity<Page<CandidateMatchResponseDto>> findMatches(
            @PathVariable UUID requestId,
            @RequestParam(required = false) BigDecimal minMatchPct,
            @RequestParam(defaultValue = "false") boolean onlyFitsAllocation,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(
                candidateMatchingService.findMatches(requestId, minMatchPct, onlyFitsAllocation, search, pageable));
    }

    @GetMapping("/candidates")
    public ResponseEntity<List<StaffingCandidateResponseDto>> findCandidates(@PathVariable UUID requestId) {
        return ResponseEntity.ok(staffingCandidateService.findByRequest(requestId));
    }

    @PostMapping("/candidates")
    public ResponseEntity<StaffingCandidateResponseDto> addCandidate(
            @PathVariable UUID requestId,
            @Valid @RequestBody StaffingCandidateAddRequestDto dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(staffingCandidateService.addCandidate(requestId, dto));
    }

    @PutMapping("/candidates/{candidateId}/outcome")
    public ResponseEntity<StaffingCandidateResponseDto> updateOutcome(
            @PathVariable UUID requestId,
            @PathVariable UUID candidateId,
            @Valid @RequestBody StaffingCandidateOutcomeRequestDto dto) {
        return ResponseEntity.ok(staffingCandidateService.updateOutcome(requestId, candidateId, dto));
    }

    @PostMapping("/candidates/{candidateId}/accept")
    public ResponseEntity<StaffingCandidateAcceptResponseDto> accept(
            @PathVariable UUID requestId,
            @PathVariable UUID candidateId,
            @Valid @RequestBody(required = false) StaffingCandidateAcceptRequestDto dto) {
        StaffingCandidateAcceptRequestDto body = dto != null ? dto : new StaffingCandidateAcceptRequestDto();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(staffingCandidateService.accept(requestId, candidateId, body));
    }

    @GetMapping("/history")
    public ResponseEntity<List<StaffingCandidateHistoryResponseDto>> findHistory(@PathVariable UUID requestId) {
        return ResponseEntity.ok(staffingCandidateService.findHistory(requestId));
    }
}
