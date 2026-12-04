# Slice 06 — Certifications

## Business Rules

- The system maintains a **global certification catalog** managed by ADMIN.
- Certifications in the catalog can be linked to one or more related skills.
- Employees can claim (add) certifications from the catalog to their profile.
- Each certification claim includes an issue date, optional expiration date, and notes.
- A claimed certification follows a simple **DRAFT → SUBMITTED → VALIDATED / REJECTED** workflow,
  similar to the skill self-assessment flow.
- Manager or Admin can add a certification directly to an employee (status starts as VALIDATED).
- Employee adds their own certification claim (status starts as DRAFT).
- Employee submits a DRAFT certification for validation → status becomes SUBMITTED.
- Manager or Admin can approve (→ VALIDATED) or reject (→ REJECTED) a SUBMITTED certification.
- `isExpired` is a **computed flag** derived from `expiration_date < today` — it is **not stored in DB**.
- Certificate documents (PDFs, file uploads) are **out of scope for MVP** — a `certificate_document` table
  can be added in a future phase to store document references.

## Workflow

```
Employee adds claim → DRAFT
       ↓ submit
    SUBMITTED
     ↙      ↘
VALIDATED   REJECTED
```

> Manager/Admin can bypass the workflow and directly add a certification as VALIDATED.

## DB Tables

### `certification`
> Global catalog of available certifications. Managed by ADMIN.

| Column      | Type      | Notes                             |
|-------------|-----------|-----------------------------------|
| id          | UUID PK   |                                   |
| name        | VARCHAR   | unique, not null                  |
| description | VARCHAR   |                                   |
| provider    | VARCHAR   | e.g. Oracle, AWS, Confluent       |
| active      | BOOLEAN   | default true (soft delete)        |
| created_at  | TIMESTAMP |                                   |

### `certification_skill`
> Links a catalog certification to one or more skills. Physical delete on join.

| Column           | Type    | Notes                        |
|------------------|---------|------------------------------|
| certification_id | UUID FK | → certification              |
| skill_id         | UUID FK | → skill                      |
| PK               |         | (certification_id, skill_id) |

### `employee_certification`
> An employee's claimed certification with lifecycle status and expiry tracking.

| Column            | Type      | Notes                                          |
|-------------------|-----------|------------------------------------------------|
| id                | UUID PK   |                                                |
| employee_id       | UUID FK   | → employee                                     |
| certification_id  | UUID FK   | → certification                                |
| issue_date        | DATE      | not null; cannot be in the future              |
| expiration_date   | DATE      | nullable; must be after issue_date if provided |
| validation_status | VARCHAR   | DRAFT / SUBMITTED / VALIDATED / REJECTED       |
| approved_by       | UUID FK   | → user, nullable (set on validation)           |
| approved_at       | TIMESTAMP | nullable (set on validation)                   |
| notes             | TEXT      | nullable                                       |
| created_at        | TIMESTAMP |                                                |
| updated_at        | TIMESTAMP |                                                |

> **Computed:** `isExpired = (expiration_date IS NOT NULL AND expiration_date < CURRENT_DATE)`
> Computed in service layer, **not stored in DB**.

> **Future table (out of MVP scope):** `certificate_document` — stores file reference
> (PDF path/URL, file name) linked to `employee_certification`.

## Enums

```
CertificationStatus: DRAFT | SUBMITTED | VALIDATED | REJECTED
```

## API Endpoints

### Certification Catalog (ADMIN manages; all roles read)
```http
GET    /api/certifications
GET    /api/certifications/{id}
POST   /api/certifications               ← ADMIN only
PUT    /api/certifications/{id}          ← ADMIN only
DELETE /api/certifications/{id}          ← ADMIN only (soft delete: active = false)
```

### Employee Self-Service (own certifications)
```http
GET    /api/me/certifications
POST   /api/me/certifications            ← creates as DRAFT
PUT    /api/me/certifications/{id}       ← DRAFT only
DELETE /api/me/certifications/{id}       ← DRAFT only
POST   /api/me/certifications/{id}/submit ← DRAFT → SUBMITTED
```

### Admin / Manager access by employee
```http
GET    /api/employees/{employeeId}/certifications
POST   /api/employees/{employeeId}/certifications   ← creates as VALIDATED directly (ADMIN/Manager)
POST   /api/certifications/requests/{id}/approve    ← SUBMITTED → VALIDATED (ADMIN/Manager)
POST   /api/certifications/requests/{id}/reject     ← SUBMITTED → REJECTED  (ADMIN/Manager)
```

## Validation Rules

- `certificationId` — required; must reference an active certification in the catalog
- `issueDate` — required; cannot be in the future
- `expirationDate` — optional; if provided, must be after `issueDate`
- Employee can only edit or delete DRAFT certifications
- Only Manager (direct reports) or Admin can approve/reject

## Backend Implementation Notes

- `CertificationService`:
  - Catalog CRUD — ADMIN only for write operations; audit CREATE, UPDATE, DELETE
  - `getMyCertifications(currentUser)` — returns own certifications
  - `addMyCertification(dto, currentUser)` — creates with status DRAFT; audit CREATE
  - `updateMyCertification(id, dto, currentUser)` — DRAFT only; ownership check; audit UPDATE
  - `deleteMyCertification(id, currentUser)` — DRAFT only; ownership check; audit DELETE
  - `submitMyCertification(id, currentUser)` — DRAFT → SUBMITTED; audit SUBMIT
  - `addCertificationForEmployee(employeeId, dto, currentUser)` — ADMIN/Manager; creates as VALIDATED; audit CREATE
  - `approveCertification(id, currentUser)` — SUBMITTED → VALIDATED; sets `approved_by`, `approved_at`; audit APPROVE
  - `rejectCertification(id, currentUser)` — SUBMITTED → REJECTED; audit REJECT
  - `getEmployeeCertifications(employeeId, currentUser)` — role-scoped
  - Compute `isExpired` flag in mapper before returning response DTO
  - Call `AuditService.log(...)` **synchronously** inside each service method

## Frontend Pages

### `/certifications` — Certifications Page
- Visible to: all roles
- **Catalog tab** (ADMIN): list all certifications, add/edit/deactivate
- **My Certifications tab** (all authenticated users): list own certifications, add new, submit for validation
- Table columns: Certification name, Provider, Issue date, Expiration date, Status, Expired badge
- Add certification form: select from catalog, enter issue/expiration date, notes
- ADMIN and LINE_MANAGER can also view team member certifications via `/employees/:id`
