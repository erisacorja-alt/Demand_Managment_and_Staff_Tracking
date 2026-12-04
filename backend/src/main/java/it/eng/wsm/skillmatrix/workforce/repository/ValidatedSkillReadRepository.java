package it.eng.wsm.skillmatrix.workforce.repository;

import it.eng.wsm.skillmatrix.entity.EmployeeSkill;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

/** Read-only view over Module 01 employee skills: VALIDATED level of ACTIVE catalog skills only. */
public interface ValidatedSkillReadRepository extends Repository<EmployeeSkill, UUID> {

    @Query("""
            SELECT es.employee.id AS employeeId, es.skill.id AS skillId, es.managerValidatedLevel AS level
            FROM EmployeeSkill es
            WHERE es.validationStatus = it.eng.wsm.skillmatrix.enums.ValidationStatus.VALIDATED
              AND es.managerValidatedLevel IS NOT NULL
              AND es.skill.status = it.eng.wsm.skillmatrix.enums.SkillStatus.ACTIVE
              AND es.skill.id IN :skillIds
            """)
    List<ValidatedSkillRow> findValidatedBySkillIds(@Param("skillIds") Collection<UUID> skillIds);

    @Query("""
            SELECT es.employee.id AS employeeId, es.skill.id AS skillId, es.managerValidatedLevel AS level
            FROM EmployeeSkill es
            WHERE es.employee.id = :employeeId
              AND es.validationStatus = it.eng.wsm.skillmatrix.enums.ValidationStatus.VALIDATED
              AND es.managerValidatedLevel IS NOT NULL
              AND es.skill.status = it.eng.wsm.skillmatrix.enums.SkillStatus.ACTIVE
              AND es.skill.id IN :skillIds
            """)
    List<ValidatedSkillRow> findValidatedByEmployeeAndSkillIds(
            @Param("employeeId") UUID employeeId,
            @Param("skillIds") Collection<UUID> skillIds);

    interface ValidatedSkillRow {

        UUID getEmployeeId();

        UUID getSkillId();

        Integer getLevel();
    }
}
