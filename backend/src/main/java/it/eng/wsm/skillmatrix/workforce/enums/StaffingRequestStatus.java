package it.eng.wsm.skillmatrix.workforce.enums;

public enum StaffingRequestStatus {
    OPEN,
    IN_PROGRESS,
    FILLED,
    CANCELLED;

    /** Shortlisting, outcome changes, acceptance and cancellation are allowed only in these statuses. */
    public boolean isActionable() {
        return this == OPEN || this == IN_PROGRESS;
    }
}
