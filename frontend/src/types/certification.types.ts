export interface Certification {
  id: string;
  name: string;
  provider: string;
  description?: string;
}

export interface EmployeeCertification {
  id: string;
  employeeId: string;
  certificationId: string;
  obtainedAt: string;
  expiresAt?: string;
  certificationName: string;
}
