package it.eng.wsm.skillmatrix.workforce.repository;

import it.eng.wsm.skillmatrix.workforce.entity.EmployeeHorizontalAssignment;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface EmployeeHorizontalAssignmentRepository extends JpaRepository<EmployeeHorizontalAssignment, UUID> {

    List<EmployeeHorizontalAssignment> findByEmployeeIdOrderByStartDateDesc(UUID employeeId);
}
