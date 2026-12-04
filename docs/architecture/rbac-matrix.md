# RBAC Matrix — Skill Matrix MVP

**Spec ref:** `docs/spec/slices/01-auth.md`  
**Enforcement:** Backend only — `@PreAuthorize` + service-layer ownership checks.  
Frontend hiding is **not** a security boundary.

---

## Roles

| Role | Code | Description |
|------|------|-------------|
| Administrator | `ADMIN` | Full access to all features |
| Employee | `EMPLOYEE` | Own profile and skills only |
| Line Manager | `LINE_MANAGER` | Direct reports only (`employee.manager_id = currentUserId`) |
| HR | `HR` | Org-wide read; cannot write skill data |

---

## Legend

| Symbol | Meaning |
|--------|---------|
| ✅ | Allowed |
| ❌ | Forbidden (returns 403) |
| 🔒 | Own data only |
| 👥 | Direct reports only |
| 📖 | Read-only |

---

## Auth

| Action | ADMIN | EMPLOYEE | LINE_MANAGER | HR |
|--------|-------|----------|--------------|----|
| `POST /api/auth/login` | ✅ | ✅ | ✅ | ✅ |
| `GET /api/auth/me` | ✅ | ✅ | ✅ | ✅ |
| `POST /api/auth/logout` | ✅ | ✅ | ✅ | ✅ |

---

## Employee Management

| Action | ADMIN | EMPLOYEE | LINE_MANAGER | HR |
|--------|-------|----------|--------------|----|
| `GET /api/employees` — list | ✅ all | ❌ | 👥 | ✅ all |
| `GET /api/employees/{id}` — detail | ✅ | 🔒 own | 👥 | ✅ |
| `POST /api/employees` — create | ✅ | ❌ | ❌ | ❌ |
| `PUT /api/employees/{id}` — update | ✅ | ❌ | ❌ | ❌ |
| `GET /api/me/employee-profile` | ✅ | ✅ | ✅ | ✅ |

> `GET /api/employees` with `skillId` filter — used by HR to search employees by skill.

---

## Skill Catalog

| Action | ADMIN | EMPLOYEE | LINE_MANAGER | HR |
|--------|-------|----------|--------------|----|
| `GET /api/skills` | ✅ | ✅ | ✅ | ✅ |
| `GET /api/skills/{id}` | ✅ | ✅ | ✅ | ✅ |
| `POST /api/skills` — create | ✅ | ❌ | ❌ | ❌ |
| `PUT /api/skills/{id}` — update | ✅ | ❌ | ❌ | ❌ |
| `DELETE /api/skills/{id}` — deactivate | ✅ | ❌ | ❌ | ❌ |
| `GET /api/skill-categories` | ✅ | ✅ | ✅ | ✅ |
| `POST /api/skill-categories` | ✅ | ❌ | ❌ | ❌ |
| `PUT /api/skill-categories/{id}` | ✅ | ❌ | ❌ | ❌ |
| `DELETE /api/skill-categories/{id}` | ✅ | ❌ | ❌ | ❌ |

---

## Employee Skills (Self-service)

| Action | ADMIN | EMPLOYEE | LINE_MANAGER | HR |
|--------|-------|----------|--------------|----|
| `GET /api/me/skills` | ✅ | ✅ | ✅ | ✅ |
| `POST /api/me/skills` — add skill | ✅ | ✅ | ✅ | 📖 (read only) |
| `PUT /api/me/skills/{id}` — edit (DRAFT only) | ✅ | 🔒 DRAFT | 🔒 DRAFT | ❌ |
| `DELETE /api/me/skills/{id}` — delete (DRAFT only) | ✅ | 🔒 DRAFT | 🔒 DRAFT | ❌ |
| `POST /api/me/skills/submit-validation` | ✅ | ✅ | ✅ | ❌ |

## Employee Skills (Admin/Manager access by employee)

| Action | ADMIN | EMPLOYEE | LINE_MANAGER | HR |
|--------|-------|----------|--------------|----|
| `GET /api/employees/{id}/skills` | ✅ | 🔒 own | 👥 | 📖 |
| `POST /api/employees/{id}/skills` | ✅ | ❌ | 👥 | ❌ |
| `PUT /api/employee-skills/{id}` | ✅ | ❌ | 👥 DRAFT | ❌ |
| `DELETE /api/employee-skills/{id}` | ✅ | ❌ | 👥 DRAFT | ❌ |

---

## Validation Workflow

| Action | ADMIN | EMPLOYEE | LINE_MANAGER | HR |
|--------|-------|----------|--------------|----|
| `GET /api/validation-requests` | ✅ all | ❌ | 👥 | ❌ |
| `GET /api/validation-requests/{id}` | ✅ | ❌ | 👥 | ❌ |
| `POST …/items/{id}/approve` | ✅ | ❌ | 👥 | ❌ |
| `POST …/items/{id}/reject` | ✅ | ❌ | 👥 | ❌ |
| `POST …/items/{id}/needs-clarification` | ✅ | ❌ | 👥 | ❌ |

> `LINE_MANAGER` ownership check: `employee.manager_id = currentUser.employeeId`  
> Managed in `ValidationRequestService` — **not** only via `@PreAuthorize`.

---

## Certifications

| Action | ADMIN | EMPLOYEE | LINE_MANAGER | HR |
|--------|-------|----------|--------------|----|
| `GET /api/certifications` | ✅ | ✅ | ✅ | ✅ |
| `GET /api/certifications/{id}` | ✅ | ✅ | ✅ | ✅ |
| `POST /api/certifications` — catalog | ✅ | ❌ | ❌ | ❌ |
| `PUT /api/certifications/{id}` | ✅ | ❌ | ❌ | ❌ |
| `DELETE /api/certifications/{id}` | ✅ | ❌ | ❌ | ❌ |
| `GET /api/me/certifications` | ✅ | ✅ | ✅ | ✅ |
| `POST /api/me/certifications` | ✅ | ✅ | ✅ | ❌ |
| `PUT /api/me/certifications/{id}` | ✅ | 🔒 DRAFT | 🔒 DRAFT | ❌ |
| `DELETE /api/me/certifications/{id}` | ✅ | 🔒 DRAFT | 🔒 DRAFT | ❌ |
| `GET /api/employees/{id}/certifications` | ✅ | 🔒 own | 👥 | 📖 |

---

## Dashboard

| Action | ADMIN | EMPLOYEE | LINE_MANAGER | HR |
|--------|-------|----------|--------------|----|
| `GET /api/dashboard/summary` | ✅ all | 🔒 own stats | 👥 team stats | ✅ org |
| `GET /api/dashboard/skills-by-category` | ✅ all | 🔒 | 👥 | ✅ org |
| `GET /api/dashboard/validation-status` | ✅ all | 🔒 | 👥 | ✅ org |
| `GET /api/dashboard/top-skills` | ✅ all | 🔒 | 👥 | ✅ org |
| `GET /api/dashboard/team-coverage` | ✅ all | 🔒 | 👥 | ✅ org |

---

## Import / Export

| Action | ADMIN | EMPLOYEE | LINE_MANAGER | HR |
|--------|-------|----------|--------------|----|
| `POST /api/import/skill-matrix/validate` | ✅ | ❌ | ❌ | ❌ |
| `POST /api/import/skill-matrix/confirm/{id}` | ✅ | ❌ | ❌ | ❌ |
| `GET /api/import/jobs` | ✅ | ❌ | ❌ | ❌ |
| `GET /api/import/jobs/{id}` | ✅ | ❌ | ❌ | ❌ |
| `GET /api/export/skill-matrix.xlsx` | ✅ all | 🔒 own | 👥 team | ✅ all |
| `GET /api/export/employees.xlsx` | ✅ all | ❌ | 👥 team | ✅ all |
| `GET /api/export/validation-status.xlsx` | ✅ all | 🔒 own | 👥 team | ✅ all |

---

## Audit Log

| Action | ADMIN | EMPLOYEE | LINE_MANAGER | HR |
|--------|-------|----------|--------------|----|
| `GET /api/audit-logs` | ✅ all | 🔒 own changes | 👥 team changes | 📖 all |
| `GET /api/audit-logs/entity/{name}/{id}` | ✅ | 🔒 own | 👥 | 📖 |

---

## Backend Implementation Checklist

### `@PreAuthorize` annotations (controller layer)
```java
// Write operations — role check only
@PreAuthorize("hasRole('ADMIN')")

// Manager + Admin
@PreAuthorize("hasAnyRole('ADMIN', 'LINE_MANAGER')")

// Any authenticated user (self-service scoped in service)
@PreAuthorize("isAuthenticated()")
```

### Ownership checks (service layer — required in addition to `@PreAuthorize`)

| Service | Check |
|---------|-------|
| `EmployeeService.findById` | `currentUser.role == EMPLOYEE → employee.userId == currentUser.id` |
| `EmployeeService.findAll` | `LINE_MANAGER → WHERE manager_id = currentUser.employeeId` |
| `EmployeeSkillService.*` | `employee.userId == currentUser.id` (for `/me/` endpoints) |
| `ValidationRequestService.*` | `employee.managerId == currentUser.employeeId` |
| `DashboardService.*` | See dashboard table above |
| `AuditLogService.findAll` | See audit log table above |
| `ExportService.*` | See export table above |

> ⚠️ **Rule:** Every service method that returns data scoped to a user MUST perform the ownership/scope check in service code — relying only on `@PreAuthorize` is NOT sufficient because it only checks role, not row-level ownership.

---

## Common RBAC Bugs to Avoid

| Bug | Prevention |
|-----|------------|
| EMPLOYEE calls `GET /api/employees` and sees all employees | `EmployeeService.findAll` must filter by `userId = currentUser.id` for EMPLOYEE role |
| LINE_MANAGER approves skill for non-direct-report | `ValidationRequestService` must check `employee.managerId == currentUser.employeeId` before any action |
| EMPLOYEE can see other employees' audit log | `AuditLogService.findAll` must filter `changedById = currentUser.id` for EMPLOYEE |
| HR can write skills | No `@PreAuthorize` with `HR` on any write endpoint — only read |
| Paginated list leaks cross-employee data | All `Page<>` queries must include a scope predicate in `Specification` |
| Export contains full data for LINE_MANAGER | `ExportService` must apply `manager_id = currentUser.employeeId` filter |
| `/api/me/skills/{id}` can be called with any ID | Service must verify `employeeSkill.employeeId == currentUser.employeeId` |

---

## Module 02 — Workforce (M2)

**Full matrix:** [`docs/tasks/module-02/m2-api-scope.md`](../tasks/module-02/m2-api-scope.md)  
**Roles added:** `PMO`, `HR_BUSINESS_PARTNER`

### Role summary

| Role | Code | M2 scope |
|------|------|----------|
| PMO | `PMO` | Full workforce write (allocations, projects, import) |
| HR Business Partner | `HR_BUSINESS_PARTNER` | Org-unit scoped read; workflow approve at HRBP stage |
| Line Manager | `LINE_MANAGER` | Direct-report allocations + engagement skills + workflow submit |
| HR | `HR` | Org-wide read on workforce catalog |
| Employee | `EMPLOYEE` | Own allocations read via scoped allocation APIs |

### Key enforcement points

| Service | Rule |
|---------|------|
| `AllocationService.create/update/end` | LM: direct reports only; PMO/Admin: unrestricted |
| `AllocationService.handleConflictCheck` | Overallocation blocked unless PMO/Admin with mandatory `reason` |
| `EngagementSkillService.addSkill` | Catalog `skill_id` only; LM for direct reports on ACTIVE allocations |
| `WorkflowService` | LM submit → HRBP approve → PMO approve |
| `WorkforceImportService` | PMO/Admin only; duplicate skip on email + project code |

### M2 API groups

- **Catalog:** `/api/clients`, `/api/projects`, `/api/horizontal-nodes`
- **Allocations:** `/api/allocations`, `/api/employees/{id}/allocation-history`
- **Engagement skills:** `/api/allocations/{id}/skills`
- **Bench:** `/api/workforce/bench`, `/api/workforce/availability`, `/api/workforce/summary`
- **Governance:** `/api/workflows`, `/api/notifications`
- **Import:** `/api/import/workforce/*`
- **Integration:** `/api/integration/workday/sync`

---

## Module 03 — Demand Management & Staffing (M3)

**Decisions:** [`docs/tasks/module-03/PLANNER.md`](../tasks/module-03/PLANNER.md) §15 (D7/D8). **Contract:** `docs/api/openapi.yaml` (tag `Staffing`).
**Access is ADMIN and PMO only, for reads and writes.** Every other role (`LINE_MANAGER`, `HR`, `HR_BUSINESS_PARTNER`, `EMPLOYEE`) gets `403` on every staffing endpoint; unauthenticated calls are rejected.

| Endpoint | ADMIN | PMO | LINE_MANAGER | HR | HR_BUSINESS_PARTNER | EMPLOYEE |
|----------|:-----:|:---:|:------------:|:--:|:-------------------:|:--------:|
| `GET /api/staffing-requests`, `GET …/{id}`, `GET …/summary` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `POST /api/staffing-requests`, `PUT …/{id}`, `POST …/{id}/cancel` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `GET …/{id}/matches` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `GET …/{id}/candidates`, `GET …/{id}/history` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `POST …/{id}/candidates` (shortlist) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `PUT …/{id}/candidates/{candidateId}/outcome` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `POST …/{id}/candidates/{candidateId}/accept` (incl. conflict override with reason) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |

### Enforcement

| Layer | Rule |
|-------|------|
| Controllers | `@PreAuthorize("hasAnyRole('ADMIN','PMO')")` on `StaffingRequestController` and `StaffingCandidateController` |
| Services | `StaffingSecuritySupport.requireStaffingUser()` is the first statement of every public method of `StaffingRequestService`, `StaffingCandidateService` and `CandidateMatchingService` |
| Row level | Candidate endpoints load the candidate by `(candidateId, requestId)`; a candidate of another request returns `404` (no cross-request access) |
| Accept | `AllocationService.create` rules still apply (employee ACTIVE, project ACTIVE/PIPELINE, conflict detection, override only ADMIN/PMO with reason) |
| Data exposure | Matches expose only VALIDATED skill names/levels, to ADMIN/PMO only; self-assessed levels, comments and unvalidated skills are never returned |
| Audit | Snapshots contain ids, statuses and counts only — never exception/outcome notes, cancel reasons or skill levels |

Tested by `StaffingRbacIntegrationTest` (real JWTs for `admin`, `pmo.user`, `manager`, `hr`, `hrbp.user`, `employee` against all 12 endpoints).
