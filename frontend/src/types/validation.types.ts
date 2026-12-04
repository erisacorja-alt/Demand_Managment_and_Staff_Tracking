import type { ValidationRequestStatus } from './enums';

export interface ValidationRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  submittedBy: string;
  reviewedBy?: string;
  status: ValidationRequestStatus;
  submittedAt: string;
  reviewedAt?: string;
  itemCount: number;
  createdAt: string;
}

export interface ValidationRequestItem {
  id: string;
  validationRequestId: string;
  employeeSkillId: string;
  skillName: string;
  categoryName: string;
  selfAssessedLevel: number;
  managerValidatedLevel?: number;
  managerComment?: string;
  status: ValidationRequestStatus;
  reviewedAt?: string;
}

export interface ValidationRequestDetail {
  id: string;
  employeeId: string;
  employeeName: string;
  submittedAt: string;
  status: ValidationRequestStatus;
  items: ValidationRequestItem[];
}

export interface ApproveItemRequest {
  managerValidatedLevel: number;
  managerComment?: string;
}

export interface RejectItemRequest {
  managerComment: string;
}

export interface ClarificationItemRequest {
  managerComment: string;
}
