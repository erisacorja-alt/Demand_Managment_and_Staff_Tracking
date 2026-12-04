package it.eng.wsm.skillmatrix.workforce.repository;

import it.eng.wsm.skillmatrix.workforce.entity.Allocation;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

/** Lean allocation projection (no employee/project joins) used by the staffing availability sweep. */
public interface StaffingAllocationReadRepository extends Repository<Allocation, UUID> {

    @Query("""
            SELECT a.employee.id AS employeeId, a.allocationPct AS allocationPct,
                   a.startDate AS startDate, a.endDate AS endDate
            FROM Allocation a
            WHERE a.startDate <= :rangeEnd
              AND (a.endDate IS NULL OR a.endDate >= :rangeStart)
            """)
    List<AllocationSliceRow> findInRange(
            @Param("rangeStart") LocalDate rangeStart,
            @Param("rangeEnd") LocalDate rangeEnd);

    @Query("""
            SELECT a.employee.id AS employeeId, a.allocationPct AS allocationPct,
                   a.startDate AS startDate, a.endDate AS endDate
            FROM Allocation a
            WHERE a.employee.id = :employeeId
              AND a.startDate <= :rangeEnd
              AND (a.endDate IS NULL OR a.endDate >= :rangeStart)
            """)
    List<AllocationSliceRow> findInRangeForEmployee(
            @Param("employeeId") UUID employeeId,
            @Param("rangeStart") LocalDate rangeStart,
            @Param("rangeEnd") LocalDate rangeEnd);

    interface AllocationSliceRow {

        UUID getEmployeeId();

        Integer getAllocationPct();

        LocalDate getStartDate();

        LocalDate getEndDate();
    }
}
