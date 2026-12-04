package it.eng.wsm.skillmatrix.workforce.enums;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.EnumSet;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class StaffingCandidateOutcomeTest {

    private static final Map<StaffingCandidateOutcome, Set<StaffingCandidateOutcome>> LEGAL = Map.of(
            StaffingCandidateOutcome.PENDING, EnumSet.of(
                    StaffingCandidateOutcome.NEEDS_FOLLOW_UP,
                    StaffingCandidateOutcome.REJECTED,
                    StaffingCandidateOutcome.ACCEPTED),
            StaffingCandidateOutcome.NEEDS_FOLLOW_UP, EnumSet.of(
                    StaffingCandidateOutcome.PENDING,
                    StaffingCandidateOutcome.REJECTED,
                    StaffingCandidateOutcome.ACCEPTED),
            StaffingCandidateOutcome.REJECTED, EnumSet.of(StaffingCandidateOutcome.PENDING),
            StaffingCandidateOutcome.ACCEPTED, EnumSet.noneOf(StaffingCandidateOutcome.class));

    @Test
    void everyFromToPair_isLegalOnlyWhenInTheTransitionTable() {
        for (StaffingCandidateOutcome from : StaffingCandidateOutcome.values()) {
            for (StaffingCandidateOutcome to : StaffingCandidateOutcome.values()) {
                assertThat(from.canTransitionTo(to))
                        .as("%s -> %s", from, to)
                        .isEqualTo(LEGAL.get(from).contains(to));
            }
        }
    }

    @Test
    void acceptedIsTerminal_andNullIsIllegal() {
        assertThat(StaffingCandidateOutcome.ACCEPTED.allowedNext()).isEmpty();
        assertThat(StaffingCandidateOutcome.PENDING.canTransitionTo(null)).isFalse();
    }

    @Test
    void fillStateIsDerivedFromAcceptedCount() {
        assertThat(StaffingFillState.of(0, 3)).isEqualTo(StaffingFillState.NOT_STARTED);
        assertThat(StaffingFillState.of(2, 3)).isEqualTo(StaffingFillState.PARTIAL);
        assertThat(StaffingFillState.of(3, 3)).isEqualTo(StaffingFillState.COMPLETE);
    }
}
