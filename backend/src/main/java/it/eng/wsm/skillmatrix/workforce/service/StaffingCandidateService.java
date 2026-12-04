package it.eng.wsm.skillmatrix.workforce.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import it.eng.wsm.skillmatrix.entity.Employee;
import it.eng.wsm.skillmatrix.entity.User;
import it.eng.wsm.skillmatrix.enums.AuditAction;
import it.eng.wsm.skillmatrix.enums.EmploymentStatus;
import it.eng.wsm.skillmatrix.exception.DuplicateResourceException;
import it.eng.wsm.skillmatrix.exception.ResourceNotFoundException;
import it.eng.wsm.skillmatrix.repository.EmployeeRepository;
import it.eng.wsm.skillmatrix.service.AuditService;
import it.eng.wsm.skillmatrix.workforce.config.StaffingProperties;
import it.eng.wsm.skillmatrix.workforce.dto.request.AllocationRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.request.StaffingCandidateAcceptRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.request.StaffingCandidateAddRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.request.StaffingCandidateOutcomeRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.AllocationResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.CandidateMatchResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingCandidateAcceptResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingCandidateHistoryResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingCandidateResponseDto;
import it.eng.wsm.skillmatrix.workforce.entity.StaffingCandidate;
import it.eng.wsm.skillmatrix.workforce.entity.StaffingCandidateHistory;
import it.eng.wsm.skillmatrix.workforce.entity.StaffingRequest;
import it.eng.wsm.skillmatrix.workforce.enums.StaffingCandidateOutcome;
import it.eng.wsm.skillmatrix.workforce.enums.StaffingRequestStatus;
import it.eng.wsm.skillmatrix.workforce.mapper.StaffingMapper;
import it.eng.wsm.skillmatrix.workforce.repository.AllocationRepository;
import it.eng.wsm.skillmatrix.workforce.repository.EmployeeLockRepository;
import it.eng.wsm.skillmatrix.workforce.repository.StaffingCandidateHistoryRepository;
import it.eng.wsm.skillmatrix.workforce.repository.StaffingCandidateRepository;
import it.eng.wsm.skillmatrix.workforce.repository.StaffingRequestRepository;
import it.eng.wsm.skillmatrix.workforce.repository.StaffingRequestSkillRepository;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
@Transactional
public class StaffingCandidateService {

    private static final String ENTITY_NAME = "StaffingCandidate";
    private static final int MAX_ROLE_NAME_LENGTH = 200;

    private final StaffingRequestRepository requestRepository;
    private final StaffingRequestSkillRepository requestSkillRepository;
    private final StaffingCandidateRepository candidateRepository;
    private final StaffingCandidateHistoryRepository historyRepository;
    private final EmployeeRepository employeeRepository;
    private final EmployeeLockRepository employeeLockRepository;
    private final AllocationRepository allocationRepository;
    private final AllocationService allocationService;
    private final CandidateMatchingService matchingService;
    private final StaffingRequestService staffingRequestService;
    private final StaffingMapper staffingMapper;
    private final StaffingSecuritySupport staffingSecuritySupport;
    private final AuditService auditService;
    private final StaffingProperties properties;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public List<StaffingCandidateResponseDto> findByRequest(UUID requestId) {
        staffingSecuritySupport.requireStaffingUser();
        StaffingRequest request = requestRepository.findById(requestId)
                .orElseThrow(() -> notFoundRequest(requestId));
        return candidateRepository.findByRequestIdWithEmployee(requestId).stream()
                .map(candidate -> toDto(candidate, request.getProject().getId()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<StaffingCandidateHistoryResponseDto> findHistory(UUID requestId) {
        staffingSecuritySupport.requireStaffingUser();
        if (!requestRepository.existsById(requestId)) {
            throw notFoundRequest(requestId);
        }
        return historyRepository.findByRequestId(requestId).stream()
                .map(staffingMapper::toHistoryDto)
                .toList();
    }

    public StaffingCandidateResponseDto addCandidate(UUID requestId, StaffingCandidateAddRequestDto dto) {
        User currentUser = staffingSecuritySupport.requireStaffingUser();
        StaffingRequest request = lockRequest(requestId);
        assertActionable(request, "shortlist candidates");

        Employee employee = employeeRepository.findById(dto.getEmployeeId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + dto.getEmployeeId()));
        if (employee.getEmploymentStatus() != EmploymentStatus.ACTIVE) {
            throw new IllegalArgumentException("Only ACTIVE employees can be shortlisted");
        }
        if (candidateRepository.existsByRequestIdAndEmployeeId(requestId, employee.getId())) {
            throw new DuplicateResourceException("Employee is already shortlisted for this staffing request");
        }

        CandidateMatchResponseDto match = matchingService.evaluateEmployee(
                request, requestSkillRepository.findByRequestIdsWithSkill(List.of(requestId)), employee);
        String exceptionNote = trimToNull(dto.getExceptionNote());
        if (!match.isRecommended()
                && (exceptionNote == null || exceptionNote.length() < properties.getExceptionNoteMinLength())) {
            throw new IllegalArgumentException("An exception note of at least "
                    + properties.getExceptionNoteMinLength()
                    + " characters is required to shortlist a candidate that is not recommended");
        }

        StaffingMatchSnapshot snapshot = new StaffingMatchSnapshot(
                match.getMatchedSkills(), match.getMissingSkills(), match.getBelowLevelSkills(),
                match.isMissingMandatory());
        StaffingCandidate candidate = candidateRepository.saveAndFlush(StaffingCandidate.builder()
                .request(request)
                .employee(employee)
                .outcome(StaffingCandidateOutcome.PENDING)
                .matchPercentage(match.getMatchPercentage())
                .recommended(match.isRecommended())
                .availabilityPct(match.getAvailabilityPct())
                .matchSnapshot(snapshot.toJson(objectMapper))
                .exceptionNote(exceptionNote)
                .addedBy(currentUser)
                .build());
        appendHistory(candidate, null, StaffingCandidateOutcome.PENDING, null, currentUser);

        auditService.logWorkforceAction(ENTITY_NAME, candidate.getId(), AuditAction.CREATE, currentUser,
                null, snapshot(candidate), null);

        if (request.getStatus() == StaffingRequestStatus.OPEN) {
            long accepted = acceptedCount(requestId);
            Map<String, Object> before = StaffingRequestService.snapshot(request, accepted, skillCount(request));
            request.setStatus(StaffingRequestStatus.IN_PROGRESS);
            request.setUpdatedBy(currentUser);
            requestRepository.saveAndFlush(request);
            auditService.logWorkforceAction(StaffingRequestService.ENTITY_NAME, requestId, AuditAction.UPDATE,
                    currentUser, before, StaffingRequestService.snapshot(request, accepted, skillCount(request)), null);
        }
        return toDto(candidate, request.getProject().getId());
    }

    public StaffingCandidateResponseDto updateOutcome(
            UUID requestId,
            UUID candidateId,
            StaffingCandidateOutcomeRequestDto dto) {
        User currentUser = staffingSecuritySupport.requireStaffingUser();
        StaffingRequest request = lockRequest(requestId);
        assertActionable(request, "change candidate outcomes");
        StaffingCandidate candidate = getCandidateOrThrow(requestId, candidateId);

        StaffingCandidateOutcome next = dto.getOutcome();
        if (next == StaffingCandidateOutcome.ACCEPTED) {
            throw new IllegalArgumentException("ACCEPTED can only be set through the accept endpoint");
        }
        StaffingCandidateOutcome previous = candidate.getOutcome();
        if (!previous.canTransitionTo(next)) {
            throw new IllegalStateException("Candidate outcome cannot change from " + previous + " to " + next);
        }
        String note = trimToNull(dto.getNote());
        if (next == StaffingCandidateOutcome.REJECTED && note == null) {
            throw new IllegalArgumentException("A note is required to reject a candidate");
        }

        Map<String, Object> before = snapshot(candidate);
        candidate.setOutcome(next);
        candidate.setOutcomeNote(note);
        candidate.setOutcomeChangedAt(Instant.now());
        candidate.setOutcomeChangedBy(currentUser);
        candidateRepository.saveAndFlush(candidate);
        appendHistory(candidate, previous, next, note, currentUser);

        AuditAction action = next == StaffingCandidateOutcome.REJECTED ? AuditAction.REJECT : AuditAction.UPDATE;
        auditService.logWorkforceAction(ENTITY_NAME, candidateId, action, currentUser,
                before, snapshot(candidate), null);
        return toDto(candidate, request.getProject().getId());
    }

    /**
     * Atomic accept: the allocation is created through {@link AllocationService#create} in the same transaction and
     * its exceptions are deliberately not caught, so any failure rolls back every staffing change.
     */
    public StaffingCandidateAcceptResponseDto accept(
            UUID requestId,
            UUID candidateId,
            StaffingCandidateAcceptRequestDto dto) {
        User currentUser = staffingSecuritySupport.requireStaffingUser();
        StaffingRequest request = lockRequest(requestId);
        assertActionable(request, "accept candidates");
        StaffingCandidate candidate = getCandidateOrThrow(requestId, candidateId);

        StaffingCandidateOutcome previous = candidate.getOutcome();
        if (previous == StaffingCandidateOutcome.ACCEPTED) {
            throw new IllegalStateException("Candidate has already been accepted");
        }
        if (!previous.canTransitionTo(StaffingCandidateOutcome.ACCEPTED)) {
            throw new IllegalStateException("A " + previous + " candidate cannot be accepted");
        }
        long acceptedBefore = acceptedCount(requestId);
        if (acceptedBefore >= request.getNumberOfResources()) {
            throw new IllegalStateException("All requested resources have already been accepted");
        }

        // Serialise concurrent accepts of the same employee across different requests before conflict detection runs.
        employeeLockRepository.findByIdForUpdate(candidate.getEmployee().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + candidate.getEmployee().getId()));

        AllocationResponseDto allocation = allocationService.create(toAllocationRequest(request, candidate, dto));

        Map<String, Object> before = snapshot(candidate);
        candidate.setAllocation(allocationRepository.getReferenceById(allocation.getId()));
        candidate.setOutcome(StaffingCandidateOutcome.ACCEPTED);
        candidate.setOutcomeChangedAt(Instant.now());
        candidate.setOutcomeChangedBy(currentUser);
        candidateRepository.saveAndFlush(candidate);
        appendHistory(candidate, previous, StaffingCandidateOutcome.ACCEPTED, null, currentUser);
        auditService.logWorkforceAction(ENTITY_NAME, candidateId, AuditAction.APPROVE, currentUser,
                before, snapshot(candidate), null);

        long acceptedAfter = acceptedBefore + 1;
        boolean filled = acceptedAfter >= request.getNumberOfResources();
        Map<String, Object> requestBefore = StaffingRequestService.snapshot(request, acceptedBefore, skillCount(request));
        if (filled) {
            request.setStatus(StaffingRequestStatus.FILLED);
            request.setFilledAt(Instant.now());
            request.setUpdatedBy(currentUser);
            requestRepository.saveAndFlush(request);
            auditService.logWorkforceAction(StaffingRequestService.ENTITY_NAME, requestId, AuditAction.CLOSE,
                    currentUser, requestBefore,
                    StaffingRequestService.snapshot(request, acceptedAfter, skillCount(request)), null);
        }

        return StaffingCandidateAcceptResponseDto.builder()
                .candidate(toDto(candidate, request.getProject().getId()))
                .request(staffingRequestService.toResponse(request))
                .allocationId(allocation.getId())
                .build();
    }

    private AllocationRequestDto toAllocationRequest(
            StaffingRequest request,
            StaffingCandidate candidate,
            StaffingCandidateAcceptRequestDto dto) {
        AllocationRequestDto allocation = new AllocationRequestDto();
        allocation.setEmployeeId(candidate.getEmployee().getId());
        allocation.setProjectId(request.getProject().getId());
        String role = StringUtils.hasText(dto.getRoleName()) ? dto.getRoleName().trim() : request.getRequestedRole();
        allocation.setRoleName(role.length() > MAX_ROLE_NAME_LENGTH ? role.substring(0, MAX_ROLE_NAME_LENGTH) : role);
        allocation.setAllocationPct(dto.getAllocationPct() != null ? dto.getAllocationPct() : request.getAllocationPct());
        allocation.setStartDate(dto.getStartDate() != null ? dto.getStartDate() : request.getStartDate());
        allocation.setEndDate(dto.getEndDate() != null ? dto.getEndDate() : request.getEndDate());
        allocation.setOverride(dto.isOverride());
        allocation.setReason(dto.getReason());
        String reference = "Staffing request " + request.getId();
        allocation.setComment(StringUtils.hasText(dto.getComment()) ? dto.getComment().trim() + " (" + reference + ")" : reference);
        return allocation;
    }

    private StaffingRequest lockRequest(UUID requestId) {
        return requestRepository.findByIdForUpdate(requestId).orElseThrow(() -> notFoundRequest(requestId));
    }

    private StaffingCandidate getCandidateOrThrow(UUID requestId, UUID candidateId) {
        return candidateRepository.findByIdAndRequestId(candidateId, requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found: " + candidateId));
    }

    private void assertActionable(StaffingRequest request, String action) {
        if (!request.getStatus().isActionable()) {
            throw new IllegalStateException(
                    "Cannot " + action + " on a staffing request in status " + request.getStatus());
        }
    }

    private long acceptedCount(UUID requestId) {
        return candidateRepository.countByRequestIdAndOutcome(requestId, StaffingCandidateOutcome.ACCEPTED);
    }

    private int skillCount(StaffingRequest request) {
        return request.getSkills().size();
    }

    private void appendHistory(
            StaffingCandidate candidate,
            StaffingCandidateOutcome previous,
            StaffingCandidateOutcome next,
            String note,
            User changedBy) {
        historyRepository.save(StaffingCandidateHistory.builder()
                .candidate(candidate)
                .previousOutcome(previous)
                .newOutcome(next)
                .note(note)
                .changedBy(changedBy)
                .build());
    }

    /** Ids, statuses and flags only: notes and skill levels never reach the audit log. */
    private static Map<String, Object> snapshot(StaffingCandidate candidate) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("id", candidate.getId());
        values.put("requestId", candidate.getRequest().getId());
        values.put("employeeId", candidate.getEmployee().getId());
        values.put("outcome", candidate.getOutcome());
        values.put("recommended", candidate.isRecommended());
        values.put("allocationId", candidate.getAllocation() != null ? candidate.getAllocation().getId() : null);
        return values;
    }

    private StaffingCandidateResponseDto toDto(StaffingCandidate candidate, UUID projectId) {
        StaffingMatchSnapshot snapshot = StaffingMatchSnapshot.fromJson(objectMapper, candidate.getMatchSnapshot());
        Employee employee = candidate.getEmployee();
        return StaffingCandidateResponseDto.builder()
                .id(candidate.getId())
                .requestId(candidate.getRequest().getId())
                .employeeId(employee.getId())
                .employeeNumber(employee.getEmployeeNumber())
                .employeeName(employee.getFirstName() + " " + employee.getLastName())
                .outcome(candidate.getOutcome())
                .matchPercentage(candidate.getMatchPercentage())
                .recommended(candidate.isRecommended())
                .availabilityPct(candidate.getAvailabilityPct())
                .matchedSkills(snapshot.matchedSkills())
                .missingSkills(snapshot.missingSkills())
                .belowLevelSkills(snapshot.belowLevelSkills())
                .missingMandatory(snapshot.missingMandatory())
                .exceptionNote(candidate.getExceptionNote())
                .outcomeNote(candidate.getOutcomeNote())
                .outcomeChangedAt(candidate.getOutcomeChangedAt())
                .allocationId(candidate.getAllocation() != null ? candidate.getAllocation().getId() : null)
                .projectId(projectId)
                .createdAt(candidate.getCreatedAt())
                .updatedAt(candidate.getUpdatedAt())
                .build();
    }

    private ResourceNotFoundException notFoundRequest(UUID requestId) {
        return new ResourceNotFoundException("Staffing request not found: " + requestId);
    }

    private static String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
