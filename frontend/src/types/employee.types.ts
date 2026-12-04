import type { EmploymentStatus } from './enums';

export interface Employee {
  id: string;
  userId: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  jobTitle?: string;
  jobProfile?: string;
  organizationUnit?: string;
  location?: string;
  managerId?: string;
  departmentId?: string;
  employmentStatus: EmploymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeRequest {
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  jobTitle?: string;
  jobProfile?: string;
  organizationUnit?: string;
  location?: string;
  managerId?: string;
  departmentId?: string;
  employmentStatus: EmploymentStatus;
}
