package it.eng.wsm.skillmatrix.workforce.enums;

import java.util.EnumSet;
import java.util.Set;

public enum StaffingCandidateOutcome {
    PENDING,
    NEEDS_FOLLOW_UP,
    ACCEPTED,
    REJECTED;

    /** Single transition table shared by every caller; ACCEPTED is terminal and entered only via the accept endpoint. */
    public Set<StaffingCandidateOutcome> allowedNext() {
        return switch (this) {
            case PENDING -> EnumSet.of(NEEDS_FOLLOW_UP, REJECTED, ACCEPTED);
            case NEEDS_FOLLOW_UP -> EnumSet.of(PENDING, REJECTED, ACCEPTED);
            case REJECTED -> EnumSet.of(PENDING);
            case ACCEPTED -> EnumSet.noneOf(StaffingCandidateOutcome.class);
        };
    }

    public boolean canTransitionTo(StaffingCandidateOutcome next) {
        return next != null && allowedNext().contains(next);
    }
}
