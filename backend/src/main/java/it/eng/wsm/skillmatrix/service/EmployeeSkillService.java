package it.eng.wsm.skillmatrix.service;

import it.eng.wsm.skillmatrix.dto.request.EmployeeSkillRequestDto;
import it.eng.wsm.skillmatrix.dto.response.EmployeeSkillResponseDto;
import it.eng.wsm.skillmatrix.entity.Employee;
import it.eng.wsm.skillmatrix.entity.EmployeeSkill;
import it.eng.wsm.skillmatrix.entity.EmployeeSkillHistory;
import it.eng.wsm.skillmatrix.entity.Skill;
import it.eng.wsm.skillmatrix.entity.User;
import it.eng.wsm.skillmatrix.enums.AuditAction;
import it.eng.wsm.skillmatrix.enums.UserRole;
import it.eng.wsm.skillmatrix.enums.ValidationStatus;
import it.eng.wsm.skillmatrix.exception.AccessDeniedException;
import it.eng.wsm.skillmatrix.exception.DuplicateResourceException;
import it.eng.wsm.skillmatrix.exception.ResourceNotFoundException;
import it.eng.wsm.skillmatrix.mapper.EmployeeSkillMapper;
import it.eng.wsm.skillmatrix.repository.EmployeeRepository;
import it.eng.wsm.skillmatrix.repository.EmployeeSkillHistoryRepository;
import it.eng.wsm.skillmatrix.repository.EmployeeSkillRepository;
import it.eng.wsm.skillmatrix.repository.SkillRepository;
import it.eng.wsm.skillmatrix.repository.UserRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class EmployeeSkillService {

    private static final String ENTITY_NAME = "EmployeeSkill";

    private final EmployeeSkillRepository employeeSkillRepository;
    private final EmployeeSkillHistoryRepository employeeSkillHistoryRepository;
    private final EmployeeRepository employeeRepository;
    private final SkillRepository skillRepository;
    private final UserRepository userRepository;
    private final EmployeeSkillMapper employeeSkillMapper;
    private final AuditService auditService;

    // ── Employee self-service ────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<EmployeeSkillResponseDto> getMySkills() {
        User currentUser = resolveCurrentUser();
        Employee employee = findEmployeeForUser(currentUser);
        return employeeSkillRepository.findByEmployeeId(employee.getId())
                .stream()
                .map(employeeSkillMapper::toResponseDto)
                .toList();
    }

    public EmployeeSkillResponseDto addSkill(EmployeeSkillRequestDto dto) {
        User currentUser = resolveCurrentUser();
        Employee employee = findEmployeeForUser(currentUser);

        Skill skill = findSkillOrThrow(dto.getSkillId());

        if (employeeSkillRepository.existsByEmployeeIdAndSkillId(employee.getId(), skill.getId())) {
            throw new DuplicateResourceException("Skill already exists in your profile");
        }

        validateLevel(dto.getSelfAssessedLevel());

        EmployeeSkill employeeSkill = EmployeeSkill.builder()
                .employee(employee)
                .skill(skill)
                .selfAssessedLevel(dto.getSelfAssessedLevel())
                .yearsOfExperience(dto.getYearsOfExperience())
                .lastUsedDate(dto.getLastUsedDate())
                .employeeComment(dto.getEmployeeComment())
                .validationStatus(ValidationStatus.DRAFT)
                .lastUpdatedDate(Instant.now())
                .build();

        EmployeeSkill saved = employeeSkillRepository.save(employeeSkill);

        snapshotHistory(saved, currentUser);

        EmployeeSkillResponseDto responseDto = employeeSkillMapper.toResponseDto(saved);
        auditService.log(ENTITY_NAME, saved.getId(), AuditAction.CREATE, currentUser, null, responseDto, null);

        return responseDto;
    }

    public EmployeeSkillResponseDto updateSkill(UUID employeeSkillId, EmployeeSkillRequestDto dto) {
        User currentUser = resolveCurrentUser();
        Employee employee = findEmployeeForUser(currentUser);

        EmployeeSkill employeeSkill = findEmployeeSkillOrThrow(employeeSkillId);
        assertOwnership(employeeSkill, employee);
        assertEditableStatus(employeeSkill);

        EmployeeSkillResponseDto oldDto = employeeSkillMapper.toResponseDto(employeeSkill);

        validateLevel(dto.getSelfAssessedLevel());
        employeeSkill.setSelfAssessedLevel(dto.getSelfAssessedLevel());
        employeeSkill.setYearsOfExperience(dto.getYearsOfExperience());
        employeeSkill.setLastUsedDate(dto.getLastUsedDate());
        employeeSkill.setEmployeeComment(dto.getEmployeeComment());
        employeeSkill.setLastUpdatedDate(Instant.now());

        EmployeeSkill saved = employeeSkillRepository.save(employeeSkill);

        snapshotHistory(saved, currentUser);

        EmployeeSkillResponseDto newDto = employeeSkillMapper.toResponseDto(saved);
        auditService.log(ENTITY_NAME, saved.getId(), AuditAction.UPDATE, currentUser, oldDto, newDto, null);

        return newDto;
    }

    public void deleteSkill(UUID employeeSkillId) {
        User currentUser = resolveCurrentUser();
        Employee employee = findEmployeeForUser(currentUser);

        EmployeeSkill employeeSkill = findEmployeeSkillOrThrow(employeeSkillId);
        assertOwnership(employeeSkill, employee);
        assertEditableStatus(employeeSkill);

        EmployeeSkillResponseDto oldDto = employeeSkillMapper.toResponseDto(employeeSkill);
        auditService.log(ENTITY_NAME, employeeSkillId, AuditAction.DELETE, currentUser, oldDto, null, null);

        employeeSkillRepository.delete(employeeSkill);
    }

    // ── Admin / Manager / HR access ─────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<EmployeeSkillResponseDto> getEmployeeSkills(UUID employeeId) {
        User currentUser = resolveCurrentUser();
        UserRole role = currentUser.getRole();

        Employee targetEmployee = findEmployeeOrThrow(employeeId);

        if (role == UserRole.LINE_MANAGER) {
            Employee managerEmployee = findEmployeeForUser(currentUser);
            if (targetEmployee.getManager() == null
                    || !targetEmployee.getManager().getId().equals(managerEmployee.getId())) {
                throw new AccessDeniedException("Line managers can only view skills of their direct reports");
            }
        } else if (role == UserRole.EMPLOYEE) {
            throw new AccessDeniedException("Employees must use /api/me/skills to view their own skills");
        }

        return employeeSkillRepository.findByEmployeeId(employeeId)
                .stream()
                .map(employeeSkillMapper::toResponseDto)
                .toList();
    }

    public EmployeeSkillResponseDto addSkillForEmployee(UUID employeeId, EmployeeSkillRequestDto dto) {
        User currentUser = resolveCurrentUser();
        assertAdminOrHrOrManager(currentUser);

        Employee employee = findEmployeeOrThrow(employeeId);
        Skill skill = findSkillOrThrow(dto.getSkillId());

        if (employeeSkillRepository.existsByEmployeeIdAndSkillId(employee.getId(), skill.getId())) {
            throw new DuplicateResourceException("Skill already exists in the employee's profile");
        }

        validateLevel(dto.getSelfAssessedLevel());

        EmployeeSkill employeeSkill = EmployeeSkill.builder()
                .employee(employee)
                .skill(skill)
                .selfAssessedLevel(dto.getSelfAssessedLevel())
                .yearsOfExperience(dto.getYearsOfExperience())
                .lastUsedDate(dto.getLastUsedDate())
                .employeeComment(dto.getEmployeeComment())
                .validationStatus(ValidationStatus.DRAFT)
                .lastUpdatedDate(Instant.now())
                .build();

        EmployeeSkill saved = employeeSkillRepository.save(employeeSkill);
        snapshotHistory(saved, currentUser);

        EmployeeSkillResponseDto responseDto = employeeSkillMapper.toResponseDto(saved);
        auditService.log(ENTITY_NAME, saved.getId(), AuditAction.CREATE, currentUser, null, responseDto,
                "Created by " + currentUser.getRole());

        return responseDto;
    }

    public EmployeeSkillResponseDto updateSkillByAdmin(UUID employeeSkillId, EmployeeSkillRequestDto dto) {
        User currentUser = resolveCurrentUser();
        assertAdminOrHrOrManager(currentUser);

        EmployeeSkill employeeSkill = findEmployeeSkillOrThrow(employeeSkillId);
        EmployeeSkillResponseDto oldDto = employeeSkillMapper.toResponseDto(employeeSkill);

        validateLevel(dto.getSelfAssessedLevel());
        employeeSkill.setSelfAssessedLevel(dto.getSelfAssessedLevel());
        employeeSkill.setYearsOfExperience(dto.getYearsOfExperience());
        employeeSkill.setLastUsedDate(dto.getLastUsedDate());
        employeeSkill.setEmployeeComment(dto.getEmployeeComment());
        employeeSkill.setLastUpdatedDate(Instant.now());

        EmployeeSkill saved = employeeSkillRepository.save(employeeSkill);
        snapshotHistory(saved, currentUser);

        EmployeeSkillResponseDto newDto = employeeSkillMapper.toResponseDto(saved);
        auditService.log(ENTITY_NAME, saved.getId(), AuditAction.UPDATE, currentUser, oldDto, newDto,
                "Updated by " + currentUser.getRole());

        return newDto;
    }

    public void deleteSkillByAdmin(UUID employeeSkillId) {
        User currentUser = resolveCurrentUser();
        assertAdminOrHrOrManager(currentUser);

        EmployeeSkill employeeSkill = findEmployeeSkillOrThrow(employeeSkillId);
        EmployeeSkillResponseDto oldDto = employeeSkillMapper.toResponseDto(employeeSkill);

        auditService.log(ENTITY_NAME, employeeSkillId, AuditAction.DELETE, currentUser, oldDto, null,
                "Deleted by " + currentUser.getRole());
        employeeSkillRepository.delete(employeeSkill);
    }

    // ── Package-visible helpers used by ValidationRequestService ────────────

    EmployeeSkill findEmployeeSkillOrThrow(UUID id) {
        return employeeSkillRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("EmployeeSkill not found with id: " + id));
    }

    void snapshotHistory(EmployeeSkill employeeSkill, User changedBy) {
        EmployeeSkillHistory history = EmployeeSkillHistory.builder()
                .employeeSkill(employeeSkill)
                .selfAssessedLevel(employeeSkill.getSelfAssessedLevel())
                .managerValidatedLevel(employeeSkill.getManagerValidatedLevel())
                .validationStatus(employeeSkill.getValidationStatus())
                .employeeComment(employeeSkill.getEmployeeComment())
                .managerComment(employeeSkill.getManagerComment())
                .changedByUser(changedBy)
                .build();
        employeeSkillHistoryRepository.save(history);
    }

    // ── Private helpers ──────────────────────────────────────────────────────

    private void assertOwnership(EmployeeSkill employeeSkill, Employee employee) {
        if (!employeeSkill.getEmployee().getId().equals(employee.getId())) {
            throw new AccessDeniedException("You can only modify your own skills");
        }
    }

    private void assertEditableStatus(EmployeeSkill employeeSkill) {
        ValidationStatus status = employeeSkill.getValidationStatus();
        if (status != ValidationStatus.DRAFT && status != ValidationStatus.NEEDS_CLARIFICATION) {
            throw new IllegalStateException(
                    "Skill cannot be modified in status: " + status
                            + ". Only DRAFT or NEEDS_CLARIFICATION skills can be edited or deleted.");
        }
    }

    private void assertAdminOrHrOrManager(User user) {
        UserRole role = user.getRole();
        if (role != UserRole.ADMIN && role != UserRole.HR && role != UserRole.LINE_MANAGER) {
            throw new AccessDeniedException("Insufficient permissions");
        }
    }

    private void validateLevel(Integer level) {
        if (level == null || level < 1 || level > 5) {
            throw new IllegalArgumentException("Knowledge level must be between 1 and 5");
        }
    }

    private Skill findSkillOrThrow(UUID skillId) {
        return skillRepository.findById(skillId)
                .orElseThrow(() -> new ResourceNotFoundException("Skill not found with id: " + skillId));
    }

    private Employee findEmployeeOrThrow(UUID id) {
        return employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found with id: " + id));
    }

    private Employee findEmployeeForUser(User user) {
        return employeeRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No employee record found for user: " + user.getUsername()));
    }

    User resolveCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String username = authentication != null ? authentication.getName() : null;

        if (username == null || username.isBlank() || "anonymousUser".equals(username)) {
            throw new ResourceNotFoundException("Authenticated user not found");
        }

        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + username));
    }
}

