package it.eng.wsm.skillmatrix.workforce.service;

import it.eng.wsm.skillmatrix.entity.Employee;
import it.eng.wsm.skillmatrix.exception.ResourceNotFoundException;
import it.eng.wsm.skillmatrix.workforce.config.StaffingProperties;
import it.eng.wsm.skillmatrix.workforce.dto.response.CandidateMatchResponseDto;
import it.eng.wsm.skillmatrix.workforce.entity.StaffingRequest;
import it.eng.wsm.skillmatrix.workforce.entity.StaffingRequestSkill;
import it.eng.wsm.skillmatrix.workforce.enums.SeniorityMatch;
import it.eng.wsm.skillmatrix.workforce.repository.EmployeeWorkforceProfileRepository;
import it.eng.wsm.skillmatrix.workforce.repository.StaffingAllocationReadRepository;
import it.eng.wsm.skillmatrix.workforce.repository.StaffingCandidateRepository;
import it.eng.wsm.skillmatrix.workforce.repository.StaffingRequestRepository;
import it.eng.wsm.skillmatrix.workforce.repository.StaffingRequestSkillRepository;
import it.eng.wsm.skillmatrix.workforce.repository.ValidatedSkillReadRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/** Computes ranked, read-only candidate matches; nothing is persisted here. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CandidateMatchingService {

    static final int MAX_PAGE_SIZE = 100;

    private final StaffingRequestRepository requestRepository;
    private final StaffingRequestSkillRepository requestSkillRepository;
    private final StaffingCandidateRepository candidateRepository;
    private final ValidatedSkillReadRepository validatedSkillReadRepository;
    private final StaffingAllocationReadRepository allocationReadRepository;
    private final EmployeeWorkforceProfileRepository workforceProfileRepository;
    private final StaffingAvailabilityCalculator availabilityCalculator;
    private final AvailabilityService availabilityService;
    private final StaffingSecuritySupport staffingSecuritySupport;
    private final StaffingProperties properties;

    public Page<CandidateMatchResponseDto> findMatches(
            UUID requestId,
            BigDecimal minMatchPct,
            boolean onlyFitsAllocation,
            String search,
            Pageable pageable) {
        var currentUser = staffingSecuritySupport.requireStaffingUser();
        StaffingRequest request = requestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Staffing request not found: " + requestId));
        List<StaffingRequestSkill> skills = requestSkillRepository.findByRequestIdsWithSkill(List.of(requestId));

        List<Employee> employees = availabilityService.loadScopedEmployees(currentUser, null);
        Set<UUID> shortlisted = new HashSet<>(candidateRepository.findEmployeeIdsByRequestId(requestId));

        String needle = StringUtils.hasText(search) ? search.trim().toLowerCase(Locale.ROOT) : null;
        List<Employee> candidates = employees.stream()
                .filter(employee -> needle == null || matchesSearch(employee, needle))
                .toList();

        List<CandidateMatchResponseDto> all = evaluate(request, skills, candidates, false, shortlisted).stream()
                .filter(match -> minMatchPct == null || match.getMatchPercentage().compareTo(minMatchPct) >= 0)
                .filter(match -> !onlyFitsAllocation || match.isFitsRequestedAllocation())
                .sorted(matchOrder(candidates))
                .toList();

        int size = Math.min(Math.max(pageable.getPageSize(), 1), MAX_PAGE_SIZE);
        Pageable effective = PageRequest.of(pageable.getPageNumber(), size);
        int from = (int) Math.min(effective.getOffset(), all.size());
        int to = Math.min(from + size, all.size());
        return new PageImpl<>(all.subList(from, to), effective, all.size());
    }

    /** Single-employee evaluation through the same code path, used when shortlisting. */
    public CandidateMatchResponseDto evaluateEmployee(
            StaffingRequest request,
            List<StaffingRequestSkill> skills,
            Employee employee) {
        return evaluate(request, skills, List.of(employee), true, Set.of()).get(0);
    }

    /** matchPercentage desc, availabilityPct desc, last name, first name, employee id. */
    private static Comparator<CandidateMatchResponseDto> matchOrder(List<Employee> employees) {
        Map<UUID, Employee> byId = new HashMap<>();
        employees.forEach(employee -> byId.put(employee.getId(), employee));
        return Comparator
                .comparing(CandidateMatchResponseDto::getMatchPercentage, Comparator.reverseOrder())
                .thenComparing(CandidateMatchResponseDto::getAvailabilityPct, Comparator.reverseOrder())
                .thenComparing(match -> byId.get(match.getEmployeeId()).getLastName(), String.CASE_INSENSITIVE_ORDER)
                .thenComparing(match -> byId.get(match.getEmployeeId()).getFirstName(), String.CASE_INSENSITIVE_ORDER)
                .thenComparing(CandidateMatchResponseDto::getEmployeeId);
    }

    private List<CandidateMatchResponseDto> evaluate(
            StaffingRequest request,
            List<StaffingRequestSkill> skills,
            List<Employee> employees,
            boolean singleEmployee,
            Set<UUID> shortlisted) {
        List<StaffingMatchScorer.RequestedSkill> requested = skills.stream()
                .sorted(Comparator.comparing(StaffingRequestSkill::isMandatory).reversed()
                        .thenComparing(skill -> skill.getSkill().getName(), String.CASE_INSENSITIVE_ORDER))
                .map(skill -> new StaffingMatchScorer.RequestedSkill(
                        skill.getSkill().getId(),
                        skill.getSkill().getName(),
                        skill.getRequiredLevel(),
                        skill.isMandatory(),
                        skill.getWeight()))
                .toList();
        List<UUID> skillIds = requested.stream().map(StaffingMatchScorer.RequestedSkill::skillId).toList();

        Map<UUID, Map<UUID, Integer>> levelsByEmployee = new HashMap<>();
        Map<UUID, List<StaffingAvailabilityCalculator.Slice>> slicesByEmployee = new HashMap<>();
        Map<UUID, String> seniorityByEmployee = new HashMap<>();
        var rangeEnd = availabilityCalculator.resolveRangeEnd(request.getStartDate(), request.getEndDate());

        if (singleEmployee) {
            UUID employeeId = employees.get(0).getId();
            validatedSkillReadRepository.findValidatedByEmployeeAndSkillIds(employeeId, skillIds)
                    .forEach(row -> addLevel(levelsByEmployee, row));
            allocationReadRepository.findInRangeForEmployee(employeeId, request.getStartDate(), rangeEnd)
                    .forEach(row -> addSlice(slicesByEmployee, row));
            workforceProfileRepository.findSeniorityAsOfForEmployee(employeeId, request.getStartDate())
                    .forEach(row -> seniorityByEmployee.putIfAbsent(row.getEmployeeId(), row.getSeniorityCode()));
        } else {
            validatedSkillReadRepository.findValidatedBySkillIds(skillIds)
                    .forEach(row -> addLevel(levelsByEmployee, row));
            allocationReadRepository.findInRange(request.getStartDate(), rangeEnd)
                    .forEach(row -> addSlice(slicesByEmployee, row));
            workforceProfileRepository.findSeniorityAsOf(request.getStartDate())
                    .forEach(row -> seniorityByEmployee.putIfAbsent(row.getEmployeeId(), row.getSeniorityCode()));
        }

        List<CandidateMatchResponseDto> results = new ArrayList<>(employees.size());
        for (Employee employee : employees) {
            StaffingMatchScorer.Result score = StaffingMatchScorer.score(
                    requested,
                    levelsByEmployee.getOrDefault(employee.getId(), Map.of()),
                    properties.getRecommendedThresholdPct());
            var availability = availabilityCalculator.compute(
                    availabilityService.computeCapacityPct(employee),
                    request.getStartDate(),
                    request.getEndDate(),
                    slicesByEmployee.getOrDefault(employee.getId(), List.of()));
            String currentSeniority = trimToNull(seniorityByEmployee.get(employee.getId()));

            results.add(CandidateMatchResponseDto.builder()
                    .employeeId(employee.getId())
                    .employeeNumber(employee.getEmployeeNumber())
                    .employeeName(employee.getFirstName() + " " + employee.getLastName())
                    .jobTitle(employee.getJobTitle())
                    .organizationUnit(employee.getOrganizationUnit())
                    .matchPercentage(score.matchPercentage())
                    .recommended(score.recommended())
                    .missingMandatory(score.missingMandatory())
                    .matchedSkills(score.matchedSkills())
                    .missingSkills(score.missingSkills())
                    .belowLevelSkills(score.belowLevelSkills())
                    .availabilityPct(availability.availabilityPct())
                    .availabilityAtStartPct(availability.availabilityAtStartPct())
                    .fitsRequestedAllocation(availability.availabilityPct() >= request.getAllocationPct())
                    .seniorityMatch(seniorityMatch(request.getSeniorityNeeded(), currentSeniority))
                    .currentSeniority(currentSeniority)
                    .alreadyShortlisted(shortlisted.contains(employee.getId()))
                    .build());
        }
        return results;
    }

    private static void addLevel(
            Map<UUID, Map<UUID, Integer>> levelsByEmployee,
            ValidatedSkillReadRepository.ValidatedSkillRow row) {
        levelsByEmployee.computeIfAbsent(row.getEmployeeId(), key -> new HashMap<>())
                .merge(row.getSkillId(), row.getLevel(), Math::max);
    }

    private static void addSlice(
            Map<UUID, List<StaffingAvailabilityCalculator.Slice>> slicesByEmployee,
            StaffingAllocationReadRepository.AllocationSliceRow row) {
        slicesByEmployee.computeIfAbsent(row.getEmployeeId(), key -> new ArrayList<>())
                .add(new StaffingAvailabilityCalculator.Slice(
                        row.getAllocationPct(), row.getStartDate(), row.getEndDate()));
    }

    static SeniorityMatch seniorityMatch(String needed, String current) {
        String neededTrimmed = trimToNull(needed);
        if (neededTrimmed == null || current == null) {
            return SeniorityMatch.UNKNOWN;
        }
        return neededTrimmed.equalsIgnoreCase(current) ? SeniorityMatch.EXACT : SeniorityMatch.DIFFERENT;
    }

    private static boolean matchesSearch(Employee employee, String needle) {
        String name = (employee.getFirstName() + " " + employee.getLastName()).toLowerCase(Locale.ROOT);
        return name.contains(needle) || employee.getEmployeeNumber().toLowerCase(Locale.ROOT).contains(needle);
    }

    private static String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
