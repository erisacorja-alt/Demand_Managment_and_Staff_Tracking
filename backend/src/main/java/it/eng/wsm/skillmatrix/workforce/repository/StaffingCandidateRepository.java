package it.eng.wsm.skillmatrix.workforce.repository;

import it.eng.wsm.skillmatrix.workforce.entity.StaffingCandidate;
import it.eng.wsm.skillmatrix.workforce.enums.StaffingCandidateOutcome;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StaffingCandidateRepository extends JpaRepository<StaffingCandidate, UUID> {

    boolean existsByRequestIdAndEmployeeId(UUID requestId, UUID employeeId);

    long countByRequestId(UUID requestId);

    long countByRequestIdAndOutcome(UUID requestId, StaffingCandidateOutcome outcome);

    @Query("""
            SELECT c FROM StaffingCandidate c
            JOIN FETCH c.employee
            WHERE c.request.id = :requestId
            ORDER BY c.createdAt ASC, c.id ASC
            """)
    List<StaffingCandidate> findByRequestIdWithEmployee(@Param("requestId") UUID requestId);

    @Query("""
            SELECT c FROM StaffingCandidate c
            JOIN FETCH c.employee
            WHERE c.id = :candidateId AND c.request.id = :requestId
            """)
    Optional<StaffingCandidate> findByIdAndRequestId(
            @Param("candidateId") UUID candidateId,
            @Param("requestId") UUID requestId);

    @Query("SELECT c.employee.id FROM StaffingCandidate c WHERE c.request.id = :requestId")
    List<UUID> findEmployeeIdsByRequestId(@Param("requestId") UUID requestId);

    /** Candidate and accepted counts for a page of requests, without per-request queries. */
    @Query("""
            SELECT c.request.id AS requestId,
                   COUNT(c) AS candidateCount,
                   COUNT(CASE WHEN c.outcome = it.eng.wsm.skillmatrix.workforce.enums.StaffingCandidateOutcome.ACCEPTED
                              THEN 1 END) AS acceptedCount
            FROM StaffingCandidate c
            WHERE c.request.id IN :requestIds
            GROUP BY c.request.id
            """)
    List<RequestCountRow> countGroupedByRequest(@Param("requestIds") Collection<UUID> requestIds);

    interface RequestCountRow {

        UUID getRequestId();

        Long getCandidateCount();

        Long getAcceptedCount();
    }
}
