package it.eng.wsm.skillmatrix.workforce.repository;

import it.eng.wsm.skillmatrix.workforce.entity.StaffingCandidateHistory;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StaffingCandidateHistoryRepository extends JpaRepository<StaffingCandidateHistory, UUID> {

    @Query("""
            SELECT h FROM StaffingCandidateHistory h
            JOIN FETCH h.candidate c
            JOIN FETCH c.employee
            JOIN FETCH h.changedBy
            WHERE c.request.id = :requestId
            ORDER BY h.changedAt DESC, h.id DESC
            """)
    List<StaffingCandidateHistory> findByRequestId(@Param("requestId") UUID requestId);
}
