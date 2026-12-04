package it.eng.wsm.skillmatrix.repository;

import it.eng.wsm.skillmatrix.entity.EmployeeSkillHistory;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface EmployeeSkillHistoryRepository extends JpaRepository<EmployeeSkillHistory, UUID> {

    List<EmployeeSkillHistory> findByEmployeeSkillIdOrderByChangedAtDesc(UUID employeeSkillId);
}

