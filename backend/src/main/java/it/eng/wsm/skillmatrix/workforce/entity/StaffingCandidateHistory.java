package it.eng.wsm.skillmatrix.workforce.entity;

import it.eng.wsm.skillmatrix.entity.User;
import it.eng.wsm.skillmatrix.workforce.enums.StaffingCandidateOutcome;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.Immutable;

/** Append-only outcome timeline: rows are never updated or deleted. */
@Entity
@Immutable
@Table(name = "staffing_candidate_history")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StaffingCandidateHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "candidate_id", nullable = false, updatable = false)
    private StaffingCandidate candidate;

    @Enumerated(EnumType.STRING)
    @Column(name = "previous_outcome", length = 20, updatable = false)
    private StaffingCandidateOutcome previousOutcome;

    @Enumerated(EnumType.STRING)
    @Column(name = "new_outcome", nullable = false, length = 20, updatable = false)
    private StaffingCandidateOutcome newOutcome;

    @Column(columnDefinition = "TEXT", updatable = false)
    private String note;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "changed_by", nullable = false, updatable = false)
    private User changedBy;

    @CreationTimestamp
    @Column(name = "changed_at", nullable = false, updatable = false)
    private Instant changedAt;

    @Builder
    private StaffingCandidateHistory(
            StaffingCandidate candidate,
            StaffingCandidateOutcome previousOutcome,
            StaffingCandidateOutcome newOutcome,
            String note,
            User changedBy) {
        this.candidate = candidate;
        this.previousOutcome = previousOutcome;
        this.newOutcome = newOutcome;
        this.note = note;
        this.changedBy = changedBy;
    }
}
