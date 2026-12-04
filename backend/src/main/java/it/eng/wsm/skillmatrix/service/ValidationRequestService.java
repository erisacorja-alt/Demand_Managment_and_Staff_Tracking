package it.eng.wsm.skillmatrix.service;

import it.eng.wsm.skillmatrix.dto.request.ApproveItemRequestDto;
import it.eng.wsm.skillmatrix.dto.request.ClarificationItemRequestDto;
import it.eng.wsm.skillmatrix.dto.request.RejectItemRequestDto;
import it.eng.wsm.skillmatrix.dto.request.SubmitValidationRequestDto;
import it.eng.wsm.skillmatrix.dto.response.ValidationRequestResponseDto;
import it.eng.wsm.skillmatrix.entity.Employee;
import it.eng.wsm.skillmatrix.entity.EmployeeSkill;
import it.eng.wsm.skillmatrix.entity.User;
import it.eng.wsm.skillmatrix.entity.ValidationRequest;
import it.eng.wsm.skillmatrix.entity.ValidationRequestItem;
import it.eng.wsm.skillmatrix.enums.AuditAction;
import it.eng.wsm.skillmatrix.enums.UserRole;
import it.eng.wsm.skillmatrix.enums.ValidationRequestStatus;
import it.eng.wsm.skillmatrix.enums.ValidationStatus;
import it.eng.wsm.skillmatrix.exception.AccessDeniedException;
import it.eng.wsm.skillmatrix.exception.ResourceNotFoundException;
import it.eng.wsm.skillmatrix.mapper.ValidationRequestMapper;
import it.eng.wsm.skillmatrix.repository.EmployeeRepository;
import it.eng.wsm.skillmatrix.repository.EmployeeSkillRepository;
import it.eng.wsm.skillmatrix.repository.ValidationRequestItemRepository;
import it.eng.wsm.skillmatrix.repository.ValidationRequestRepository;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class ValidationRequestService {

    private static final String ENTITY_NAME = "ValidationRequest";

    private final ValidationRequestRepository validationRequestRepository;
    private final ValidationRequestItemRepository validationRequestItemRepository;
    private final EmployeeSkillRepository employeeSkillRepository;
    private final EmployeeRepository employeeRepository;
    private final ValidationRequestMapper validationRequestMapper;
    private final EmployeeSkillService employeeSkillService;
    private final AuditService auditService;

    // ── Submit (called from MeController) ───────────────────────────────────

    @Transactional
    public ValidationRequestResponseDto submitForValidation(SubmitValidationRequestDto dto) {
        User currentUser = employeeSkillService.resolveCurrentUser();
        Employee employee = findEmployeeForUser(currentUser);

        List<UUID> skillIds = dto.getEmployeeSkillIds();
        List<EmployeeSkill> skills = new ArrayList<>();

        for (UUID id : skillIds) {
            EmployeeSkill es = employeeSkillService.findEmployeeSkillOrThrow(id);
            if (!es.getEmployee().getId().equals(employee.getId())) {
                throw new AccessDeniedException("You can only submit your own skills: " + id);
            }
            if (es.getValidationStatus() != ValidationStatus.DRAFT
                    && es.getValidationStatus() != ValidationStatus.NEEDS_CLARIFICATION) {
                throw new IllegalStateException(
                        "Skill " + id + " is not in DRAFT or NEEDS_CLARIFICATION status — cannot submit");
            }
            skills.add(es);
        }

        Instant now = Instant.now();

        ValidationRequest validationRequest = ValidationRequest.builder()
                .employee(employee)
                .submittedBy(currentUser)
                .status(ValidationRequestStatus.SUBMITTED)
                .submittedAt(now)
                .build();

        ValidationRequest savedRequest = validationRequestRepository.save(validationRequest);

        for (EmployeeSkill es : skills) {
            ValidationRequestItem item = ValidationRequestItem.builder()
                    .validationRequest(savedRequest)
                    .employeeSkill(es)
                    .selfAssessedLevel(es.getSelfAssessedLevel())
                    .status(ValidationRequestStatus.SUBMITTED)
                    .build();
            validationRequestItemRepository.save(item);

            es.setValidationStatus(ValidationStatus.SUBMITTED);
            es.setLastUpdatedDate(now);
            employeeSkillRepository.save(es);

            employeeSkillService.snapshotHistory(es, currentUser);
        }

        auditService.log(ENTITY_NAME, savedRequest.getId(), AuditAction.SUBMIT, currentUser, null,
                savedRequest.getId().toString(), null);

        // reload with items
        ValidationRequest reloaded = findValidationRequestOrThrow(savedRequest.getId());
        return validationRequestMapper.toResponseDto(reloaded);
    }

    // ── Query ────────────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public Page<ValidationRequestResponseDto> getValidationRequests(
            String employeeSearch,
            UUID managerId,
            ValidationRequestStatus status,
            LocalDate dateFrom,
            LocalDate dateTo,
            Pageable pageable) {

        User currentUser = employeeSkillService.resolveCurrentUser();
        UserRole role = currentUser.getRole();

        UUID effectiveManagerId = managerId;

        if (role == UserRole.LINE_MANAGER) {
            Employee managerEmployee = findEmployeeForUser(currentUser);
            effectiveManagerId = managerEmployee.getId();
        } else if (role == UserRole.EMPLOYEE) {
            throw new AccessDeniedException("Employees cannot list all validation requests");
        }

        final UUID finalManagerId = effectiveManagerId;

        Specification<ValidationRequest> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (employeeSearch != null && !employeeSearch.isBlank()) {
                String pattern = "%" + employeeSearch.trim().toLowerCase(java.util.Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("employee").get("firstName")), pattern),
                        cb.like(cb.lower(root.get("employee").get("lastName")), pattern),
                        cb.like(cb.lower(root.get("employee").get("email")), pattern)));
            }

            if (finalManagerId != null) {
                // Filter by employee's manager
                predicates.add(cb.equal(root.get("employee").get("manager").get("id"), finalManagerId));
            }

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }

            if (dateFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(
                        root.get("submittedAt"),
                        dateFrom.atStartOfDay().toInstant(java.time.ZoneOffset.UTC)));
            }

            if (dateTo != null) {
                predicates.add(cb.lessThanOrEqualTo(
                        root.get("submittedAt"),
                        dateTo.plusDays(1).atStartOfDay().toInstant(java.time.ZoneOffset.UTC)));
            }

            return predicates.isEmpty() ? cb.conjunction() : cb.and(predicates.toArray(new Predicate[0]));
        };

        return validationRequestRepository.findAll(spec, pageable)
                .map(validationRequestMapper::toResponseDto);
    }

    @Transactional(readOnly = true)
    public ValidationRequestResponseDto getValidationRequestById(UUID requestId) {
        User currentUser = employeeSkillService.resolveCurrentUser();
        ValidationRequest request = findValidationRequestOrThrow(requestId);
        assertCanViewRequest(currentUser, request);
        return validationRequestMapper.toResponseDto(request);
    }

    // ── Item-level actions ───────────────────────────────────────────────────

    @Transactional
    public ValidationRequestResponseDto approveItem(UUID requestId, UUID itemId, ApproveItemRequestDto dto) {
        User currentUser = employeeSkillService.resolveCurrentUser();
        assertIsManager(currentUser);

        ValidationRequest request = findValidationRequestOrThrow(requestId);
        assertRequestIsSubmitted(request);
        ValidationRequestItem item = findItemOrThrow(requestId, itemId);

        // ADMIN bypasses direct-report check; LINE_MANAGER must own the employee
        if (currentUser.getRole() == UserRole.LINE_MANAGER) {
            Employee managerEmployee = findEmployeeForUser(currentUser);
            assertManagerOwnsEmployee(request.getEmployee(), managerEmployee);
        }

        int validatedLevel = dto.getManagerValidatedLevel();

        Instant now = Instant.now();

        // Update item
        item.setManagerValidatedLevel(validatedLevel);
        item.setManagerComment(dto.getManagerComment());
        item.setStatus(ValidationRequestStatus.APPROVED);
        item.setReviewedAt(now);
        validationRequestItemRepository.save(item);

        // Update employee skill
        EmployeeSkill employeeSkill = item.getEmployeeSkill();
        employeeSkill.setManagerValidatedLevel(validatedLevel);
        employeeSkill.setManagerComment(dto.getManagerComment());
        employeeSkill.setValidationStatus(ValidationStatus.VALIDATED);
        employeeSkill.setLastValidatedDate(now);
        employeeSkill.setLastUpdatedDate(now);
        employeeSkillRepository.save(employeeSkill);

        employeeSkillService.snapshotHistory(employeeSkill, currentUser);

        auditService.log("EmployeeSkill", employeeSkill.getId(), AuditAction.APPROVE, currentUser,
                null, null, "Approved in request: " + requestId);
        auditService.log(ENTITY_NAME, requestId, AuditAction.APPROVE, currentUser,
                null, null, "Item " + itemId + " approved");

        // Auto-rollup request status
        rollupRequestStatus(request, currentUser, now);

        return validationRequestMapper.toResponseDto(findValidationRequestOrThrow(requestId));
    }

    @Transactional
    public ValidationRequestResponseDto rejectItem(UUID requestId, UUID itemId, RejectItemRequestDto dto) {
        User currentUser = employeeSkillService.resolveCurrentUser();
        assertIsManager(currentUser);

        ValidationRequest request = findValidationRequestOrThrow(requestId);
        assertRequestIsSubmitted(request);
        ValidationRequestItem item = findItemOrThrow(requestId, itemId);

        if (currentUser.getRole() == UserRole.LINE_MANAGER) {
            Employee managerEmployee = findEmployeeForUser(currentUser);
            assertManagerOwnsEmployee(request.getEmployee(), managerEmployee);
        }

        Instant now = Instant.now();

        item.setManagerComment(dto.getManagerComment());
        item.setStatus(ValidationRequestStatus.REJECTED);
        item.setReviewedAt(now);
        validationRequestItemRepository.save(item);

        EmployeeSkill employeeSkill = item.getEmployeeSkill();
        employeeSkill.setManagerComment(dto.getManagerComment());
        employeeSkill.setValidationStatus(ValidationStatus.REJECTED);
        employeeSkill.setLastUpdatedDate(now);
        employeeSkillRepository.save(employeeSkill);

        employeeSkillService.snapshotHistory(employeeSkill, currentUser);

        auditService.log("EmployeeSkill", employeeSkill.getId(), AuditAction.REJECT, currentUser,
                null, null, "Rejected in request: " + requestId);
        auditService.log(ENTITY_NAME, requestId, AuditAction.REJECT, currentUser,
                null, null, "Item " + itemId + " rejected");

        rollupRequestStatus(request, currentUser, now);

        return validationRequestMapper.toResponseDto(findValidationRequestOrThrow(requestId));
    }

    @Transactional
    public ValidationRequestResponseDto requestClarificationItem(UUID requestId, UUID itemId,
            ClarificationItemRequestDto dto) {
        User currentUser = employeeSkillService.resolveCurrentUser();
        assertIsManager(currentUser);

        ValidationRequest request = findValidationRequestOrThrow(requestId);
        assertRequestIsSubmitted(request);
        ValidationRequestItem item = findItemOrThrow(requestId, itemId);

        if (currentUser.getRole() == UserRole.LINE_MANAGER) {
            Employee managerEmployee = findEmployeeForUser(currentUser);
            assertManagerOwnsEmployee(request.getEmployee(), managerEmployee);
        }

        Instant now = Instant.now();

        item.setManagerComment(dto.getManagerComment());
        item.setStatus(ValidationRequestStatus.NEEDS_CLARIFICATION);
        item.setReviewedAt(now);
        validationRequestItemRepository.save(item);

        EmployeeSkill employeeSkill = item.getEmployeeSkill();
        employeeSkill.setManagerComment(dto.getManagerComment());
        employeeSkill.setValidationStatus(ValidationStatus.NEEDS_CLARIFICATION);
        employeeSkill.setLastUpdatedDate(now);
        employeeSkillRepository.save(employeeSkill);

        employeeSkillService.snapshotHistory(employeeSkill, currentUser);

        auditService.log("EmployeeSkill", employeeSkill.getId(), AuditAction.REQUEST_CLARIFICATION, currentUser,
                null, null, "Clarification requested in request: " + requestId);
        auditService.log(ENTITY_NAME, requestId, AuditAction.REQUEST_CLARIFICATION, currentUser,
                null, null, "Item " + itemId + " needs clarification");

        rollupRequestStatus(request, currentUser, now);

        return validationRequestMapper.toResponseDto(findValidationRequestOrThrow(requestId));
    }

    // ── Auto-rollup ──────────────────────────────────────────────────────────

    /**
     * After each item action, check if all items are resolved and update the request status.
     * Priority: NEEDS_CLARIFICATION > REJECTED > APPROVED (all resolved only)
     */
    private void rollupRequestStatus(ValidationRequest request, User reviewer, Instant now) {
        List<ValidationRequestItem> items = validationRequestItemRepository
                .findByValidationRequestId(request.getId());

        boolean anyStillSubmitted = items.stream()
                .anyMatch(i -> i.getStatus() == ValidationRequestStatus.SUBMITTED);

        if (anyStillSubmitted) {
            // Not all items resolved yet; keep request SUBMITTED
            return;
        }

        boolean anyNeedsClarification = items.stream()
                .anyMatch(i -> i.getStatus() == ValidationRequestStatus.NEEDS_CLARIFICATION);
        boolean anyRejected = items.stream()
                .anyMatch(i -> i.getStatus() == ValidationRequestStatus.REJECTED);
        boolean allApproved = items.stream()
                .allMatch(i -> i.getStatus() == ValidationRequestStatus.APPROVED);

        ValidationRequestStatus newStatus;
        if (anyNeedsClarification) {
            newStatus = ValidationRequestStatus.NEEDS_CLARIFICATION;
        } else if (anyRejected) {
            newStatus = ValidationRequestStatus.REJECTED;
        } else if (allApproved) {
            newStatus = ValidationRequestStatus.APPROVED;
        } else {
            return;
        }

        request.setStatus(newStatus);
        request.setReviewedBy(reviewer);
        request.setReviewedAt(now);
        validationRequestRepository.save(request);
    }

    // ── Private helpers ──────────────────────────────────────────────────────

    private ValidationRequest findValidationRequestOrThrow(UUID id) {
        return validationRequestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("ValidationRequest not found with id: " + id));
    }

    private ValidationRequestItem findItemOrThrow(UUID requestId, UUID itemId) {
        ValidationRequestItem item = validationRequestItemRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("ValidationRequestItem not found with id: " + itemId));
        if (!item.getValidationRequest().getId().equals(requestId)) {
            throw new ResourceNotFoundException("Item " + itemId + " does not belong to request " + requestId);
        }
        return item;
    }

    private void assertRequestIsSubmitted(ValidationRequest request) {
        if (request.getStatus() != ValidationRequestStatus.SUBMITTED) {
            throw new IllegalStateException(
                    "ValidationRequest is not in SUBMITTED status — current status: " + request.getStatus());
        }
    }

    private void assertIsManager(User user) {
        if (user.getRole() != UserRole.LINE_MANAGER && user.getRole() != UserRole.ADMIN) {
            throw new AccessDeniedException("Only LINE_MANAGER or ADMIN can perform validation actions");
        }
    }

    private void assertManagerOwnsEmployee(Employee employee, Employee managerEmployee) {
        if (employee.getManager() == null
                || !employee.getManager().getId().equals(managerEmployee.getId())) {
            throw new AccessDeniedException(
                    "You are not the direct manager of employee: " + employee.getId());
        }
    }

    private void assertCanViewRequest(User user, ValidationRequest request) {
        UserRole role = user.getRole();
        if (role == UserRole.ADMIN || role == UserRole.HR) {
            return;
        }
        if (role == UserRole.LINE_MANAGER) {
            Employee managerEmployee = findEmployeeForUser(user);
            Employee requestEmployee = request.getEmployee();
            if (requestEmployee.getManager() == null
                    || !requestEmployee.getManager().getId().equals(managerEmployee.getId())) {
                throw new AccessDeniedException("You can only view requests for your direct reports");
            }
            return;
        }
        // EMPLOYEE: can view their own requests
        Employee employee = findEmployeeForUser(user);
        if (!request.getEmployee().getId().equals(employee.getId())) {
            throw new AccessDeniedException("You can only view your own validation requests");
        }
    }


    private Employee findEmployeeForUser(User user) {
        return employeeRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No employee record found for user: " + user.getUsername()));
    }
}




