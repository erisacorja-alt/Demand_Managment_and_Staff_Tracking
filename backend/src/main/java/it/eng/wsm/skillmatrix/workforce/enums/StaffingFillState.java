package it.eng.wsm.skillmatrix.workforce.enums;

public enum StaffingFillState {
    NOT_STARTED,
    PARTIAL,
    COMPLETE;

    public static StaffingFillState of(long acceptedCount, int numberOfResources) {
        if (acceptedCount <= 0) {
            return NOT_STARTED;
        }
        return acceptedCount >= numberOfResources ? COMPLETE : PARTIAL;
    }
}
