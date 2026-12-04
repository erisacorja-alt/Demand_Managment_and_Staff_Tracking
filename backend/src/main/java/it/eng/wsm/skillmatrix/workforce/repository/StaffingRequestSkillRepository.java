package it.eng.wsm.skillmatrix.workforce.repository;

import it.eng.wsm.skillmatrix.workforce.entity.StaffingRequestSkill;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StaffingRequestSkillRepository extends JpaRepository<StaffingRequestSkill, UUID> {

    @Query("""
            SELECT rs FROM StaffingRequestSkill rs
            JOIN FETCH rs.skill
            WHERE rs.request.id IN :requestIds
            """)
    List<StaffingRequestSkill> findByRequestIdsWithSkill(@Param("requestIds") Collection<UUID> requestIds);
}
