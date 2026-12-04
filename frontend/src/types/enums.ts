export enum UserRole {
  ADMIN = 'ADMIN',
  EMPLOYEE = 'EMPLOYEE',
  LINE_MANAGER = 'LINE_MANAGER',
  HR = 'HR',
  PMO = 'PMO',
  HR_BUSINESS_PARTNER = 'HR_BUSINESS_PARTNER'
}

export enum WorkforceType {
  EMPLOYEE = 'EMPLOYEE',
  B2B = 'B2B',
  SUPPLIER = 'SUPPLIER'
}

export enum ValidationStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  VALIDATED = 'VALIDATED',
  REJECTED = 'REJECTED',
  NEEDS_CLARIFICATION = 'NEEDS_CLARIFICATION',
  ARCHIVED = 'ARCHIVED'
}

export enum ValidationRequestStatus {
  SUBMITTED = 'SUBMITTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  NEEDS_CLARIFICATION = 'NEEDS_CLARIFICATION',
  CANCELLED = 'CANCELLED'
}

export enum SkillStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  DEPRECATED = 'DEPRECATED'
}

export enum EmploymentStatus {
  ACTIVE = 'ACTIVE',
  ON_LEAVE = 'ON_LEAVE',
  TERMINATED = 'TERMINATED'
}

export enum KnowledgeLevel {
  BEGINNER = 1,
  INTERMEDIATE = 2,
  EXPERIENCED = 3,
  ADVANCED = 4,
  MASTER = 5
}

export enum StaffingRequestStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  FILLED = 'FILLED',
  CANCELLED = 'CANCELLED'
}

export enum StaffingFillState {
  NOT_STARTED = 'NOT_STARTED',
  PARTIAL = 'PARTIAL',
  COMPLETE = 'COMPLETE'
}

export enum StaffingCandidateOutcome {
  PENDING = 'PENDING',
  NEEDS_FOLLOW_UP = 'NEEDS_FOLLOW_UP',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED'
}

export enum StaffingSeniorityMatch {
  EXACT = 'EXACT',
  DIFFERENT = 'DIFFERENT',
  UNKNOWN = 'UNKNOWN'
}
