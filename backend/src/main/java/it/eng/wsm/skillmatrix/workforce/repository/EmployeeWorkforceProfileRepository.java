package it.eng.wsm.skillmatrix.workforce.repository;

import it.eng.wsm.skillmatrix.workforce.entity.EmployeeWorkforceProfile;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EmployeeWorkforceProfileRepository extends JpaRepository<EmployeeWorkforceProfile, UUID> {

    /** Rows with a seniority code effective on or before {@code asOf}, newest first (callers keep the first per employee). */
    @Query("""
            SELECT p.employee.id AS employeeId, p.seniorityCode AS seniorityCode
            FROM EmployeeWorkforceProfile p
            WHERE p.seniorityCode IS NOT NULL
              AND p.effectiveDate <= :asOf
            ORDER BY p.effectiveDate DESC, p.importedAt DESC
            """)
    List<SeniorityRow> findSeniorityAsOf(@Param("asOf") LocalDate asOf);

    @Query("""
            SELECT p.employee.id AS employeeId, p.seniorityCode AS seniorityCode
            FROM EmployeeWorkforceProfile p
            WHERE p.employee.id = :employeeId
              AND p.seniorityCode IS NOT NULL
              AND p.effectiveDate <= :asOf
            ORDER BY p.effectiveDate DESC, p.importedAt DESC
            """)
    List<SeniorityRow> findSeniorityAsOfForEmployee(
            @Param("employeeId") UUID employeeId,
            @Param("asOf") LocalDate asOf);

    interface SeniorityRow {

        UUID getEmployeeId();

        String getSeniorityCode();
    }
}
