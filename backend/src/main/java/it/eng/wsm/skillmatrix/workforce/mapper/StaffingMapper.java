package it.eng.wsm.skillmatrix.workforce.mapper;

import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingCandidateHistoryResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingRequestResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.StaffingRequestSkillResponseDto;
import it.eng.wsm.skillmatrix.workforce.entity.StaffingCandidateHistory;
import it.eng.wsm.skillmatrix.workforce.entity.StaffingRequest;
import it.eng.wsm.skillmatrix.workforce.entity.StaffingRequestSkill;
import it.eng.wsm.skillmatrix.workforce.enums.StaffingFillState;
import java.util.Comparator;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface StaffingMapper {

    @Mapping(target = "skillId", source = "skill.id")
    @Mapping(target = "skillName", source = "skill.name")
    StaffingRequestSkillResponseDto toSkillDto(StaffingRequestSkill entity);

    @Mapping(target = "projectId", source = "project.id")
    @Mapping(target = "projectName", source = "project.name")
    @Mapping(target = "projectCode", source = "project.code")
    @Mapping(target = "skills", ignore = true)
    @Mapping(target = "acceptedCount", ignore = true)
    @Mapping(target = "remainingCount", ignore = true)
    @Mapping(target = "fillState", ignore = true)
    @Mapping(target = "candidateCount", ignore = true)
    StaffingRequestResponseDto toRequestBaseDto(StaffingRequest entity);

    @Mapping(target = "candidateId", source = "candidate.id")
    @Mapping(target = "employeeName", expression = "java(candidateEmployeeName(entity))")
    @Mapping(target = "changedByName", source = "changedBy.username")
    StaffingCandidateHistoryResponseDto toHistoryDto(StaffingCandidateHistory entity);

    default StaffingRequestResponseDto toRequestDto(
            StaffingRequest request,
            List<StaffingRequestSkill> skills,
            long acceptedCount,
            long candidateCount) {
        StaffingRequestResponseDto dto = toRequestBaseDto(request);
        dto.setSkills(skills.stream()
                .sorted(Comparator.comparing(StaffingRequestSkill::isMandatory).reversed()
                        .thenComparing(skill -> skill.getSkill().getName(), String.CASE_INSENSITIVE_ORDER))
                .map(this::toSkillDto)
                .toList());
        dto.setAcceptedCount(acceptedCount);
        dto.setRemainingCount(Math.max(0, request.getNumberOfResources() - acceptedCount));
        dto.setFillState(StaffingFillState.of(acceptedCount, request.getNumberOfResources()));
        dto.setCandidateCount(candidateCount);
        return dto;
    }

    default String candidateEmployeeName(StaffingCandidateHistory history) {
        var employee = history.getCandidate().getEmployee();
        return employee.getFirstName() + " " + employee.getLastName();
    }
}
