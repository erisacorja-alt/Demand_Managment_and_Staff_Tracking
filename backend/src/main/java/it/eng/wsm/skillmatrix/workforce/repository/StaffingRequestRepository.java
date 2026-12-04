package it.eng.wsm.skillmatrix.workforce.repository;

import it.eng.wsm.skillmatrix.workforce.entity.StaffingRequest;
import jakarta.persistence.LockModeType;
import jakarta.persistence.QueryHint;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.QueryHints;
import org.springframework.data.repository.query.Param;

public interface StaffingRequestRepository
        extends JpaRepository<StaffingRequest, UUID>, JpaSpecificationExecutor<StaffingRequest> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "5000"))
    @Query("SELECT r FROM StaffingRequest r WHERE r.id = :id")
    Optional<StaffingRequest> findByIdForUpdate(@Param("id") UUID id);

    /** One row per request with its accepted count, so the dashboard needs a single query. */
    @Query("""
            SELECT r.id AS id,
                   r.status AS status,
                   r.numberOfResources AS numberOfResources,
                   r.startDate AS startDate,
                   (SELECT COUNT(c) FROM StaffingCandidate c
                     WHERE c.request = r
                       AND c.outcome = it.eng.wsm.skillmatrix.workforce.enums.StaffingCandidateOutcome.ACCEPTED)
                       AS acceptedCount
            FROM StaffingRequest r
            """)
    List<SummaryRow> findSummaryRows();

    interface SummaryRow {

        UUID getId();

        it.eng.wsm.skillmatrix.workforce.enums.StaffingRequestStatus getStatus();

        Integer getNumberOfResources();

        LocalDate getStartDate();

        Long getAcceptedCount();
    }
}
