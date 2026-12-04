import { isAxiosError } from 'axios';
import { StaffingCandidateOutcome, StaffingRequestStatus } from '../../types/enums';

export const RECOMMENDED_THRESHOLD = 80;
export const EXCEPTION_NOTE_MIN_LENGTH = 10;

const { PENDING, NEEDS_FOLLOW_UP, ACCEPTED, REJECTED } = StaffingCandidateOutcome;

// Mirrors the backend candidate transition table (contract: ACCEPTED is reachable only via the accept endpoint).
export const CANDIDATE_TRANSITIONS: Record<StaffingCandidateOutcome, StaffingCandidateOutcome[]> = {
  [PENDING]: [NEEDS_FOLLOW_UP, REJECTED, ACCEPTED],
  [NEEDS_FOLLOW_UP]: [PENDING, REJECTED, ACCEPTED],
  [REJECTED]: [PENDING],
  [ACCEPTED]: []
};

export const getLegalOutcomeTargets = (from: StaffingCandidateOutcome): StaffingCandidateOutcome[] =>
  CANDIDATE_TRANSITIONS[from].filter((target) => target !== ACCEPTED);

export const canAcceptCandidate = (from: StaffingCandidateOutcome): boolean =>
  CANDIDATE_TRANSITIONS[from].includes(ACCEPTED);

export const isRequestActive = (status: StaffingRequestStatus): boolean =>
  status === StaffingRequestStatus.OPEN || status === StaffingRequestStatus.IN_PROGRESS;

export const isRecommendedMatch = (matchPercentage: number, missingMandatory: boolean): boolean =>
  matchPercentage >= RECOMMENDED_THRESHOLD && !missingMandatory;

export const formatEnumLabel = (value: string): string =>
  value
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiErrorInfo {
  status?: number;
  message: string;
  fieldErrors: ApiFieldError[];
}

export const getApiErrorInfo = (error: unknown, fallback = 'Something went wrong. Please try again.'): ApiErrorInfo => {
  if (isAxiosError(error)) {
    const data = (error.response?.data ?? {}) as { message?: string; fieldErrors?: ApiFieldError[] };
    return {
      status: error.response?.status,
      message: data.message || error.message || fallback,
      fieldErrors: Array.isArray(data.fieldErrors) ? data.fieldErrors : []
    };
  }

  return { message: error instanceof Error ? error.message : fallback, fieldErrors: [] };
};
