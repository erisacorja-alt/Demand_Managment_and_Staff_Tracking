package it.eng.wsm.skillmatrix.workforce.service;

import it.eng.wsm.skillmatrix.entity.Skill;
import it.eng.wsm.skillmatrix.entity.User;
import it.eng.wsm.skillmatrix.enums.AuditAction;
import it.eng.wsm.skillmatrix.enums.SkillStatus;
import it.eng.wsm.skillmatrix.exception.ResourceNotFoundException;
import it.eng.wsm.skillmatrix.repository.SkillRepository;
import it.eng.wsm.skillmatrix.service.AuditService;
import it.eng.wsm.skillmatrix.workforce.config.StaffingProperties;
import it.eng.wsm.skillmatrix.workforce.dto.request.StaffingCancelRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.request.StaffingRequestRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.request.StaffingRequestSkillRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingRequestResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingRequestSummaryResponseDto;
import it.eng.wsm.skillmatrix.workforce.entity.Project;
import it.eng.wsm.skillmatrix.workforce.entity.StaffingCandidate;
import it.eng.wsm.skillmatrix.workforce.entity.StaffingRequest;
import it.eng.wsm.skillmatrix.workforce.entity.StaffingRequestSkill;
import it.eng.wsm.skillmatrix.workforce.enums.ProjectStatus;
import it.eng.wsm.skillmatrix.workforce.enums.StaffingCandidateOutcome;
import it.eng.wsm.skillmatrix.workforce.enums.StaffingFillState;
import it.eng.wsm.skillmatrix.workforce.enums.StaffingRequestStatus;
import it.eng.wsm.skillmatrix.workforce.mapper.StaffingMapper;
import it.eng.wsm.skillmatrix.workforce.repository.ProjectRepository;
import it.eng.wsm.skillmatrix.workforce.repository.StaffingCandidateRepository;
import it.eng.wsm.skillmatrix.workforce.repository.StaffingRequestRepository;
import it.eng.wsm.skillmatrix.workforce.repository.StaffingRequestSkillRepository;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
@Transactional
public class StaffingRequestService {

    static final String ENTITY_NAME = "StaffingRequest";
    private static final int MAX_PAGE_SIZE = 100;
    private static final int STARTING_SOON_DAYS = 30;
    private static final Set<String> SORTABLE_FIELDS = Set.of("startDate", "createdAt", "requestedRole", "status");

    private final StaffingRequestRepository requestRepository;
    private final StaffingRequestSkillRepository requestSkillRepository;
    private final StaffingCandidateRepository candidateRepository;
    private final ProjectRepository projectRepository;
    private final SkillRepository skillRepository;
    private final StaffingMapper staffingMapper;
    private final StaffingSecuritySupport staffingSecuritySupport;
    private final AuditService auditService;
    private final StaffingProperties properties;

    public StaffingRequestResponseDto create(StaffingRequestRequestDto dto) {
        User currentUser = staffingSecuritySupport.requireStaffingUser();
        Project project = getProjectOrThrow(dto.getProjectId());
        assertProjectAllocatable(project);
        validateDates(dto.getStartDate(), dto.getEndDate());
        Map<UUID, Skill> skills = resolveSkills(dto.getSkills());

        StaffingRequest request = StaffingRequest.builder()
                .project(project)
                .requestedRole(dto.getRequestedRole().trim())
                .numberOfResources(dto.getNumberOfResources())
                .allocationPct(dto.getAllocationPct())
                .seniorityNeeded(trimToNull(dto.getSeniorityNeeded()))
                .rangeCode(trimToNull(dto.getRangeCode()))
                .startDate(dto.getStartDate())
                .endDate(dto.getEndDate())
                .status(StaffingRequestStatus.OPEN)
                .notes(trimToNull(dto.getNotes()))
                .createdBy(currentUser)
                .updatedBy(currentUser)
                .build();
        for (StaffingRequestSkillRequestDto skillDto : dto.getSkills()) {
            request.getSkills().add(toSkillEntity(request, skills.get(skillDto.getSkillId()), skillDto));
        }
        StaffingRequest saved = requestRepository.saveAndFlush(request);

        auditService.logWorkforceAction(ENTITY_NAME, saved.getId(), AuditAction.CREATE, currentUser,
                null, snapshot(saved, 0, saved.getSkills().size()), null);
        return toResponse(saved);
    }

    public StaffingRequestResponseDto update(UUID id, StaffingRequestRequestDto dto) {
        User currentUser = staffingSecuritySupport.requireStaffingUser();
        StaffingRequest request = getRequestForUpdateOrThrow(id);
        if (request.getStatus() != StaffingRequestStatus.OPEN) {
            throw new IllegalStateException(
                    "Only OPEN staffing requests can be updated (current status: " + request.getStatus() + ")");
        }

        long candidates = candidateRepository.countByRequestId(id);
        long accepted = candidateRepository.countByRequestIdAndOutcome(id, StaffingCandidateOutcome.ACCEPTED);
        if (dto.getNumberOfResources() < accepted) {
            throw new IllegalArgumentException("Number of resources cannot be lower than the accepted count");
        }
        boolean projectChanged = !request.getProject().getId().equals(dto.getProjectId());
        if (projectChanged && candidates > 0) {
            throw new IllegalStateException("The project cannot be changed once candidates have been shortlisted");
        }
        validateDates(dto.getStartDate(), dto.getEndDate());
        Map<UUID, Skill> skills = resolveSkills(dto.getSkills());
        Project project = request.getProject();
        if (projectChanged) {
            project = getProjectOrThrow(dto.getProjectId());
            assertProjectAllocatable(project);
        }

        Map<String, Object> before = snapshot(request, accepted, request.getSkills().size());

        request.setProject(project);
        request.setRequestedRole(dto.getRequestedRole().trim());
        request.setNumberOfResources(dto.getNumberOfResources());
        request.setAllocationPct(dto.getAllocationPct());
        request.setSeniorityNeeded(trimToNull(dto.getSeniorityNeeded()));
        request.setRangeCode(trimToNull(dto.getRangeCode()));
        request.setStartDate(dto.getStartDate());
        request.setEndDate(dto.getEndDate());
        request.setNotes(trimToNull(dto.getNotes()));
        request.setUpdatedBy(currentUser);
        syncSkills(request, dto.getSkills(), skills);
        requestRepository.saveAndFlush(request);

        auditService.logWorkforceAction(ENTITY_NAME, id, AuditAction.UPDATE, currentUser,
                before, snapshot(request, accepted, request.getSkills().size()), null);
        return toResponse(request);
    }

    public StaffingRequestResponseDto cancel(UUID id, StaffingCancelRequestDto dto) {
        User currentUser = staffingSecuritySupport.requireStaffingUser();
        StaffingRequest request = getRequestForUpdateOrThrow(id);
        if (!request.getStatus().isActionable()) {
            throw new IllegalStateException(
                    "Staffing request cannot be cancelled in status " + request.getStatus());
        }
        long accepted = candidateRepository.countByRequestIdAndOutcome(id, StaffingCandidateOutcome.ACCEPTED);
        Map<String, Object> before = snapshot(request, accepted, request.getSkills().size());

        request.setStatus(StaffingRequestStatus.CANCELLED);
        request.setCancelReason(dto.getReason().trim());
        request.setCancelledAt(Instant.now());
        request.setCancelledBy(currentUser);
        request.setUpdatedBy(currentUser);
        requestRepository.saveAndFlush(request);

        auditService.logWorkforceAction(ENTITY_NAME, id, AuditAction.CLOSE, currentUser,
                before, snapshot(request, accepted, request.getSkills().size()), null);
        return toResponse(request);
    }

    @Transactional(readOnly = true)
    public Page<StaffingRequestResponseDto> findAll(
            StaffingRequestStatus status,
            UUID projectId,
            StaffingFillState fillState,
            String search,
            LocalDate startFrom,
            LocalDate startTo,
            Pageable pageable) {
        staffingSecuritySupport.requireStaffingUser();
        Pageable effective = sanitize(pageable);
        Page<StaffingRequest> page = requestRepository.findAll(
                buildSpecification(status, projectId, fillState, search, startFrom, startTo), effective);

        List<UUID> ids = page.getContent().stream().map(StaffingRequest::getId).toList();
        Map<UUID, List<StaffingRequestSkill>> skillsByRequest = ids.isEmpty()
                ? Map.of()
                : requestSkillRepository.findByRequestIdsWithSkill(ids).stream()
                        .collect(Collectors.groupingBy(skill -> skill.getRequest().getId()));
        Map<UUID, StaffingCandidateRepository.RequestCountRow> counts = ids.isEmpty()
                ? Map.of()
                : candidateRepository.countGroupedByRequest(ids).stream()
                        .collect(Collectors.toMap(StaffingCandidateRepository.RequestCountRow::getRequestId,
                                Function.identity()));

        return page.map(request -> {
            var row = counts.get(request.getId());
            return staffingMapper.toRequestDto(
                    request,
                    skillsByRequest.getOrDefault(request.getId(), List.of()),
                    row != null ? row.getAcceptedCount() : 0,
                    row != null ? row.getCandidateCount() : 0);
        });
    }

    @Transactional(readOnly = true)
    public StaffingRequestResponseDto findById(UUID id) {
        staffingSecuritySupport.requireStaffingUser();
        return toResponse(getRequestOrThrow(id));
    }

    @Transactional(readOnly = true)
    public StaffingRequestSummaryResponseDto summary() {
        staffingSecuritySupport.requireStaffingUser();
        LocalDate startingSoonLimit = LocalDate.now().plusDays(STARTING_SOON_DAYS);
        long open = 0;
        long inProgress = 0;
        long partial = 0;
        long filled = 0;
        long cancelled = 0;
        long gap = 0;
        long startingSoon = 0;

        for (var row : requestRepository.findSummaryRows()) {
            long accepted = row.getAcceptedCount() != null ? row.getAcceptedCount() : 0;
            switch (row.getStatus()) {
                case OPEN -> open++;
                case IN_PROGRESS -> inProgress++;
                case FILLED -> filled++;
                case CANCELLED -> cancelled++;
            }
            if (row.getStatus().isActionable()) {
                gap += Math.max(0, row.getNumberOfResources() - accepted);
                if (StaffingFillState.of(accepted, row.getNumberOfResources()) == StaffingFillState.PARTIAL) {
                    partial++;
                }
                if (accepted == 0 && !row.getStartDate().isAfter(startingSoonLimit)) {
                    startingSoon++;
                }
            }
        }
        return StaffingRequestSummaryResponseDto.builder()
                .openCount(open)
                .inProgressCount(inProgress)
                .partiallyFilledCount(partial)
                .filledCount(filled)
                .cancelledCount(cancelled)
                .openHeadcountGap(gap)
                .startingSoonUnstaffedCount(startingSoon)
                .build();
    }

    /** Builds the response of one request (skills + counts) inside the caller's transaction. */
    StaffingRequestResponseDto toResponse(StaffingRequest request) {
        List<StaffingRequestSkill> skills = requestSkillRepository.findByRequestIdsWithSkill(List.of(request.getId()));
        return staffingMapper.toRequestDto(
                request,
                skills,
                candidateRepository.countByRequestIdAndOutcome(request.getId(), StaffingCandidateOutcome.ACCEPTED),
                candidateRepository.countByRequestId(request.getId()));
    }

    static Map<String, Object> snapshot(StaffingRequest request, long acceptedCount, int skillCount) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("id", request.getId());
        values.put("projectId", request.getProject().getId());
        values.put("status", request.getStatus());
        values.put("numberOfResources", request.getNumberOfResources());
        values.put("allocationPct", request.getAllocationPct());
        values.put("acceptedCount", acceptedCount);
        values.put("skillCount", skillCount);
        return values;
    }

    private Pageable sanitize(Pageable pageable) {
        Sort sort = pageable.getSort();
        if (sort.isUnsorted()) {
            sort = Sort.by(Sort.Direction.DESC, "createdAt");
        }
        for (Sort.Order order : sort) {
            if (!SORTABLE_FIELDS.contains(order.getProperty())) {
                throw new IllegalArgumentException("Invalid sort field: '" + order.getProperty()
                        + "'. Allowed: " + String.join(", ", new java.util.TreeSet<>(SORTABLE_FIELDS)));
            }
        }
        int size = Math.min(Math.max(pageable.getPageSize(), 1), MAX_PAGE_SIZE);
        return PageRequest.of(pageable.getPageNumber(), size, sort.and(Sort.by("id")));
    }

    private Specification<StaffingRequest> buildSpecification(
            StaffingRequestStatus status,
            UUID projectId,
            StaffingFillState fillState,
            String search,
            LocalDate startFrom,
            LocalDate startTo) {
        return (root, query, cb) -> {
            boolean countQuery = Long.class.equals(query.getResultType()) || long.class.equals(query.getResultType());
            if (!countQuery) {
                root.fetch("project", JoinType.INNER);
            }
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (projectId != null) {
                predicates.add(cb.equal(root.get("project").get("id"), projectId));
            }
            if (startFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.<LocalDate>get("startDate"), startFrom));
            }
            if (startTo != null) {
                predicates.add(cb.lessThanOrEqualTo(root.<LocalDate>get("startDate"), startTo));
            }
            if (StringUtils.hasText(search)) {
                String pattern = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
                Join<StaffingRequest, Project> project = root.join("project", JoinType.INNER);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("requestedRole")), pattern),
                        cb.like(cb.lower(project.get("name")), pattern),
                        cb.like(cb.lower(project.get("code")), pattern)));
            }
            if (fillState != null) {
                predicates.add(fillStatePredicate(root, query.subquery(Long.class), cb, fillState));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private Predicate fillStatePredicate(
            Root<StaffingRequest> root,
            Subquery<Long> accepted,
            jakarta.persistence.criteria.CriteriaBuilder cb,
            StaffingFillState fillState) {
        Root<StaffingCandidate> candidate = accepted.from(StaffingCandidate.class);
        accepted.select(cb.count(candidate)).where(
                cb.equal(candidate.get("request"), root),
                cb.equal(candidate.get("outcome"), StaffingCandidateOutcome.ACCEPTED));
        return switch (fillState) {
            case NOT_STARTED -> cb.equal(accepted, 0L);
            case PARTIAL -> cb.and(cb.gt(accepted, 0L), cb.lt(accepted, root.<Integer>get("numberOfResources")));
            case COMPLETE -> cb.ge(accepted, root.<Integer>get("numberOfResources"));
        };
    }

    private Map<UUID, Skill> resolveSkills(List<StaffingRequestSkillRequestDto> inputs) {
        Set<UUID> seen = new HashSet<>();
        for (StaffingRequestSkillRequestDto input : inputs) {
            if (!seen.add(input.getSkillId())) {
                throw new IllegalArgumentException("Duplicate skill in request: " + input.getSkillId());
            }
        }
        Map<UUID, Skill> skills = new HashMap<>();
        skillRepository.findAllById(seen).forEach(skill -> skills.put(skill.getId(), skill));
        for (UUID skillId : seen) {
            Skill skill = skills.get(skillId);
            if (skill == null) {
                throw new IllegalArgumentException("Skill not found in catalog: " + skillId);
            }
            if (skill.getStatus() != SkillStatus.ACTIVE) {
                throw new IllegalArgumentException("Skill is not ACTIVE: " + skill.getName());
            }
        }
        return skills;
    }

    /** Updates rows in place by skill id so the unique (request, skill) constraint never sees a delete/insert clash. */
    private void syncSkills(StaffingRequest request, List<StaffingRequestSkillRequestDto> inputs, Map<UUID, Skill> skills) {
        Map<UUID, StaffingRequestSkillRequestDto> wanted = new LinkedHashMap<>();
        inputs.forEach(input -> wanted.put(input.getSkillId(), input));

        request.getSkills().removeIf(existing -> !wanted.containsKey(existing.getSkill().getId()));
        Set<UUID> existingIds = new HashSet<>();
        for (StaffingRequestSkill existing : request.getSkills()) {
            StaffingRequestSkillRequestDto input = wanted.get(existing.getSkill().getId());
            existing.setRequiredLevel(input.getRequiredLevel());
            existing.setMandatory(input.getMandatory());
            existing.setWeight(weightFor(input.getMandatory()));
            existingIds.add(existing.getSkill().getId());
        }
        wanted.forEach((skillId, input) -> {
            if (!existingIds.contains(skillId)) {
                request.getSkills().add(toSkillEntity(request, skills.get(skillId), input));
            }
        });
    }

    private StaffingRequestSkill toSkillEntity(StaffingRequest request, Skill skill, StaffingRequestSkillRequestDto input) {
        return StaffingRequestSkill.builder()
                .request(request)
                .skill(skill)
                .requiredLevel(input.getRequiredLevel())
                .mandatory(input.getMandatory())
                .weight(weightFor(input.getMandatory()))
                .build();
    }

    private int weightFor(boolean mandatory) {
        return mandatory ? properties.getMandatoryPoints() : properties.getPreferredPoints();
    }

    private void validateDates(LocalDate startDate, LocalDate endDate) {
        if (endDate != null && endDate.isBefore(startDate)) {
            throw new IllegalArgumentException("End date must be on or after start date");
        }
    }

    private void assertProjectAllocatable(Project project) {
        if (project.getStatus() != ProjectStatus.ACTIVE && project.getStatus() != ProjectStatus.PIPELINE) {
            throw new IllegalArgumentException("Project must be ACTIVE or PIPELINE to receive staffing requests");
        }
    }

    private Project getProjectOrThrow(UUID id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found: " + id));
    }

    private StaffingRequest getRequestOrThrow(UUID id) {
        return requestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staffing request not found: " + id));
    }

    private StaffingRequest getRequestForUpdateOrThrow(UUID id) {
        return requestRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staffing request not found: " + id));
    }

    private static String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
