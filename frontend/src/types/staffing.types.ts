import type {
  StaffingCandidateOutcome,
  StaffingFillState,
  StaffingRequestStatus,
  StaffingSeniorityMatch
} from './enums';

export interface StaffingRequestSkill {
  id: string;
  skillId: string;
  skillName: string;
  requiredLevel: number;
  mandatory: boolean;
  weight: number;
}

export interface StaffingRequestSkillInput {
  skillId: string;
  requiredLevel: number;
  mandatory: boolean;
}

export interface StaffingRequest {
  id: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  requestedRole: string;
  numberOfResources: number;
  allocationPct: number;
  seniorityNeeded: string | null;
  rangeCode: string | null;
  startDate: string;
  endDate: string | null;
  status: StaffingRequestStatus;
  notes: string | null;
  filledAt: string | null;
  cancelReason: string | null;
  cancelledAt: string | null;
  acceptedCount: number;
  remainingCount: number;
  fillState: StaffingFillState;
  candidateCount: number;
  skills: StaffingRequestSkill[];
  createdAt: string;
  updatedAt: string;
}

export interface StaffingRequestInput {
  projectId: string;
  requestedRole: string;
  numberOfResources: number;
  allocationPct: number;
  seniorityNeeded?: string;
  rangeCode?: string;
  startDate: string;
  endDate?: string;
  notes?: string;
  skills: StaffingRequestSkillInput[];
}

export interface StaffingCancelInput {
  reason: string;
}

export interface StaffingSummary {
  openCount: number;
  inProgressCount: number;
  partiallyFilledCount: number;
  filledCount: number;
  cancelledCount: number;
  openHeadcountGap: number;
  startingSoonUnstaffedCount: number;
}

export interface StaffingRequestFilters {
  status?: StaffingRequestStatus;
  projectId?: string;
  fillState?: StaffingFillState;
  search?: string;
  startFrom?: string;
  startTo?: string;
  page?: number;
  size?: number;
  sort?: string;
}

export interface SkillMatchItem {
  skillId: string;
  skillName: string;
  requiredLevel: number;
  mandatory: boolean;
  validatedLevel: number | null;
}

export interface CandidateMatch {
  employeeId: string;
  employeeNumber: string;
  employeeName: string;
  jobTitle: string | null;
  organizationUnit: string | null;
  matchPercentage: number;
  recommended: boolean;
  missingMandatory: boolean;
  matchedSkills: SkillMatchItem[];
  missingSkills: SkillMatchItem[];
  belowLevelSkills: SkillMatchItem[];
  availabilityPct: number;
  availabilityAtStartPct: number;
  fitsRequestedAllocation: boolean;
  seniorityMatch: StaffingSeniorityMatch;
  currentSeniority: string | null;
  alreadyShortlisted: boolean;
}

export interface CandidateMatchFilters {
  minMatchPct?: number;
  onlyFitsAllocation?: boolean;
  search?: string;
  page?: number;
  size?: number;
}

export interface StaffingCandidate {
  id: string;
  requestId: string;
  employeeId: string;
  employeeNumber: string;
  employeeName: string;
  outcome: StaffingCandidateOutcome;
  matchPercentage: number;
  recommended: boolean;
  availabilityPct: number;
  matchedSkills: SkillMatchItem[];
  missingSkills: SkillMatchItem[];
  belowLevelSkills: SkillMatchItem[];
  missingMandatory: boolean;
  exceptionNote: string | null;
  outcomeNote: string | null;
  outcomeChangedAt: string | null;
  allocationId: string | null;
  projectId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AddCandidateInput {
  employeeId: string;
  exceptionNote?: string;
}

export interface CandidateOutcomeInput {
  outcome: StaffingCandidateOutcome;
  note?: string;
}

export interface AcceptCandidateInput {
  allocationPct?: number;
  startDate?: string;
  endDate?: string;
  roleName?: string;
  comment?: string;
  override?: boolean;
  reason?: string;
}

export interface AcceptCandidateResponse {
  candidate: StaffingCandidate;
  request: StaffingRequest;
  allocationId: string;
}

export interface StaffingHistoryEntry {
  id: string;
  candidateId: string;
  employeeName: string;
  previousOutcome: StaffingCandidateOutcome | null;
  newOutcome: StaffingCandidateOutcome;
  note: string | null;
  changedByName: string;
  changedAt: string;
}

export interface StaffingPagedResponse<T> {
  content: T[];
  // Spring VIA_DTO emits a nested `page` block; the flat fields are tolerated for older/mocked responses.
  page?: { size: number; number: number; totalElements: number; totalPages: number };
  totalElements?: number;
  totalPages?: number;
  size?: number;
  number?: number;
}
