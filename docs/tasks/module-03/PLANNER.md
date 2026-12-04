# Module 03 — Demand Management & Staffing Tracking: Implementation Planner

| | |
|---|---|
| **Document type** | Technical implementation roadmap (planning only — **no Module 03 code exists yet**) |
| **Location** | `docs/tasks/module-03/PLANNER.md` (follows the repo convention `docs/tasks/module-NN/`) |
| **Companion brief** | [README.md](./README.md) (Module 03 implementation brief — this planner expands it) |
| **Baseline inspected** | Repository snapshot `project-am-ns-skill-matrix-feat-m2-epic-09-deploy` (not a git checkout; inspected 2026-12-03) |
| **Audience** | Developers and GitHub Copilot agents implementing Module 03 |
| **Status** | Draft v1 — D1–D8 confirmed on 2026-12-03; Phase 1 baseline outstanding; Phase 2 in progress |

> **Path note.** The request that produced this planner referred to `docs/module-02/...`. In this repository those files live in
> `docs/tasks/module-02/` (e.g. `docs/tasks/module-02/epic-05-staffing.md`). All paths below are **repo-root relative** and were checked
> against the real tree.

---

## How to read this document

### Status labels (used consistently everywhere)

| Label | Meaning |
|---|---|
| **VERIFIED** | Confirmed by reading the actual source in this repository on the inspection date. |
| **NOT VERIFIED** | Could not be confirmed from source/inspection (e.g. tests not executed, behaviour not exercised at runtime). Do not rely on it. |
| **PROPOSED** | A design suggestion made by this planner. Nothing of this kind exists in the repo. |
| **PENDING STAKEHOLDER DECISION** | A business rule or behaviour that must be confirmed by stakeholders before it becomes a requirement. |
| **PROVISIONAL** | Working assumption taken from the Module 03 brief; used for planning but **not** a confirmed requirement. |

### Rules for implementers

1. Do **not** treat any **PROVISIONAL** or **PROPOSED** item as confirmed. Build it behind configuration or a clearly isolated component so it can change cheaply.
2. Follow the canonical-source order in `.github/copilot-instructions.md` (slices → OpenAPI → data model → RBAC matrix → existing code patterns), **but** note the drift documented in [section 2.9](#29-documentation-drift-implementers-must-know): that file is stale for Module 02/03 in several places (e.g. it says the next migration is `007`). For Module 03 the order of authority is: stakeholder-confirmed decisions → this planner → [README.md](./README.md) → existing code patterns.
3. Module 01 data is **read-only** for Module 03. Avoid editing Module 01 files; add new read-only repositories in the `workforce` package instead.
4. Do not mark a checklist item complete (section 16) without evidence (test output, review, or inspection note).

### Contents

1. [Project Overview](#1-project-overview)
2. [Existing Architecture Assessment](#2-existing-architecture-assessment)
3. [Module 03 Scope](#3-module-03-scope)
4. [Functional Requirements](#4-functional-requirements)
5. [Business Rules](#5-business-rules)
6. [Request and Candidate Lifecycles](#6-request-and-candidate-lifecycles)
7. [Database Implementation Plan](#7-database-implementation-plan)
8. [Backend Implementation Plan](#8-backend-implementation-plan)
9. [Frontend Implementation Plan](#9-frontend-implementation-plan)
10. [Security and RBAC](#10-security-and-rbac)
11. [Implementation Phases](#11-implementation-phases)
12. [Testing Strategy](#12-testing-strategy)
13. [Risks and Dependencies](#13-risks-and-dependencies)
14. [Definition of Done](#14-definition-of-done)
15. [Stakeholder Decisions](#15-stakeholder-decisions)
16. [Progress Tracking](#16-progress-tracking)
- [Appendix A — Repository evidence index](#appendix-a--repository-evidence-index)
- [Appendix B — Existing code reuse map](#appendix-b--existing-code-reuse-map)

---

## 1. Project Overview

### 1.1 Objectives

Module 03 lets **PMO and Admin users**:

1. Record **staffing demand** (a *staffing request*) against an existing project: role, number of resources, seniority, date range, and requested skills.
2. **Find suitable employees** by combining validated Module 01 skills with Module 02 availability, with a transparent match explanation (matched skills, missing skills, availability %, seniority status).
3. Build a **shortlist**, including below-threshold candidates with an exception note.
4. Record a **candidate outcome** (`PENDING`, `NEEDS_FOLLOW_UP`, `ACCEPTED`, `REJECTED`).
5. **Hand accepted candidates to the existing allocation flow** (no duplicated allocation logic) and keep the request's fill status consistent (partial → complete).

### 1.2 Business purpose

Module 02 gives PMO a reliable view of *who is available*. What it does not yet give is the **demand side**: a record of what the delivery organisation asked for and how each ask was answered. Today (per `optimal-spec.md` §5.1 and `docs/tasks/module-02/epic-05-staffing.md`) this happens outside the system. Module 03 closes the loop *demand → candidate → decision → allocation* and gives PMO traceability of staffing outcomes.

### 1.3 Relationship with Modules 01 and 02

| Module | Role for Module 03 | Direction |
|---|---|---|
| **Module 01 — Skill Matrix** | Source of the skill catalog (`skill`), employee skills (`employee_skill`) and the manager-validation workflow (`validation_request*`). Module 03 reads **only** `VALIDATED` employee skills and the catalog. | **Read-only** |
| **Module 02 — Workforce Management** | Source of projects (`project`), allocations (`allocation`, `AllocationService`), availability computation (`AvailabilityService`, `ConflictDetectionService`), seniority data (`employee_workforce_profile`), RBAC scoping (`ScopeService`, `WorkforceSecuritySupport`), audit (`AuditService`). Module 03 **creates allocations only through `AllocationService`**. | Read + call existing services |
| **Module 03** | Owns three new aggregates: staffing request, requested skills, staffing candidate (plus optional candidate history). | New |

### 1.4 Expected final outcome

- A PMO/Admin user can create → update → cancel a staffing request, define requested skills, run candidate matching on demand, shortlist candidates, record outcomes, and accept a candidate, which creates a real allocation through the existing service.
- Multi-resource requests track **partial** fill and flip to `FILLED` automatically when the headcount is reached; overfilling is impossible, including under concurrent acceptance.
- All writes are enforced by the backend (not only hidden in the UI), audited, and covered by automated tests; Module 01 and Module 02 regression suites still pass.
- Stakeholder-confirmed lifecycle, thresholds and permissions replace every **PROVISIONAL** rule in [section 5](#5-business-rules).

---

## 2. Existing Architecture Assessment

> Everything marked **VERIFIED** below was read from source on the inspection date. **No test suite was executed** during the inspection, so the pass/fail state of existing tests is **NOT VERIFIED**.

### 2.1 Frontend architecture — VERIFIED

| Aspect | Finding | Evidence |
|---|---|---|
| Stack | React 18, Vite 5, TypeScript 5, MUI v5, React Router v6, TanStack Query v5, Axios, Zustand 4, Vitest + Testing Library + MSW | `frontend/package.json` |
| Path aliases | `@api`, `@components`, `@features`, `@layout`, `@lib`, `@mocks`, `@pages`, `@store`, `@types` | `frontend/vite.config.ts` |
| Routing | Single route table, lazy-loaded pages, nested `ProtectedRoute allowedRoles={[...]}` wrappers inside `AppLayout` | `frontend/src/router/AppRouter.tsx`, `frontend/src/router/ProtectedRoute.tsx` |
| Existing workforce routes | `/workforce/dashboard` (ADMIN, PMO), `/workforce/projects` and `/workforce/projects/:id` (ADMIN, PMO, HR, HRBP), `/workforce/bench` and `/workforce/availability` (ADMIN, PMO, LM, HR, HRBP), `/workforce/import` (ADMIN, PMO), `/workforce/workflows` (ADMIN, PMO, LM, HRBP), `/my-assignments` (any authenticated) | `AppRouter.tsx` |
| **No staffing route exists** | No `/workforce/staffing*` route, page, API module or type. | `AppRouter.tsx`; full-text search for "staffing" in code returns docs only |
| **No `/workforce/allocations` route** | Documented in `docs/tasks/module-02/epic-09-deploy.md` but absent from the route table. Allocations are managed in the **Project detail** page via dialogs. | `AppRouter.tsx`, `frontend/src/pages/Workforce/ProjectDetail/index.tsx` |
| Page layout convention | `frontend/src/pages/<Name>/index.tsx`; workforce pages in `frontend/src/pages/Workforce/<Name>/index.tsx`; default-exported function components | `frontend/src/pages/**` |
| API layer | Per-domain modules in `frontend/src/features/<domain>/*Api.ts` exporting React Query hooks (`useQuery`/`useMutation` + `invalidateQueries`) over a shared Axios instance | `frontend/src/features/allocation/allocationApi.ts`, `frontend/src/features/workforce/workforceApi.ts` |
| HTTP client | `frontend/src/api/axiosClient.ts`: bearer token from store; 401 → logout + redirect; **global error toast only for 400/403/500** (404/409 are not toasted — components must handle them) | `axiosClient.ts` |
| Auth store | Zustand `persist` to **`sessionStorage`** (key `auth-storage`). *Note: `.github/copilot-instructions.md` says "memory only" — the code differs.* | `frontend/src/store/authStore.ts` |
| Reusable components | `DataTable` (skeleton loading, empty state, pagination, selectable rows), `StatusChip`, `ConfirmDialog`, `SkillPickerDialog`, `LevelSelect`, `DateField`, `CommentField`, `SkillLevelBadge`, `WorkforcePageHeader` (breadcrumbs + title + actions), `NotificationBell` | `frontend/src/components/index.ts` |
| Navigation | Role-filtered sidebar array `navigationItems` | `frontend/src/layout/Sidebar.tsx` |
| Allocation UI | `AllocationCreateDialog` (props: `open`, `onClose`, `defaultEmployeeId?`, `defaultProjectId?` only), conflict handling via `parseAllocationConflict`, override only for ADMIN/PMO | `frontend/src/features/allocation/AllocationCreateDialog.tsx`, `allocationApi.ts` |
| Types | One file per domain in `frontend/src/types/`; enums in `types/enums.ts` | `frontend/src/types/*.ts` |
| Frontend enum drift | `EmploymentStatus` in `enums.ts` is `ACTIVE/ON_LEAVE/TERMINATED`; backend is `ACTIVE/INACTIVE/NEW_HIRE/PENDING_VALIDATION`. Only `ACTIVE` is common. | `frontend/src/types/enums.ts` vs `backend/.../enums/EmploymentStatus.java` |
| Tests | Vitest + MSW: `frontend/src/automation/automation.test.tsx` (route smoke per role), `frontend/src/router/AppRouter.test.tsx`, layout and page tests. MSW handlers in `frontend/src/mocks/handlers.ts`, `workforceHandlers.ts` | `frontend/src/**/*.test.tsx` |
| E2E | Playwright specs one-per-epic in `e2e/` with helpers in `e2e/helpers/` (`auth.ts`, `workforce.ts`, `pace.ts`, `run-id.ts`) | `e2e/*.spec.ts` |

### 2.2 Backend architecture — VERIFIED

| Aspect | Finding | Evidence |
|---|---|---|
| Stack | Java 21, Spring Boot 3.3.5, Spring Data JPA, Spring Security (JWT), Liquibase, MapStruct 1.5.5, Lombok, springdoc-openapi, Apache POI | `backend/pom.xml` |
| Base package | `it.eng.wsm.skillmatrix`. **Module 01** lives in flat packages (`controller`, `service`, `repository`, `entity`, `dto`, `mapper`, `enums`, `exception`, `security`, `config`). **Module 02** lives under `it.eng.wsm.skillmatrix.workforce.{controller,dto.request,dto.response,entity,enums,mapper,repository,scheduler,service}` | `backend/src/main/java/it/eng/wsm/skillmatrix/**` |
| Context path | `server.servlet.context-path: /wms/skillmatrix`; endpoints are `/api/...` under that prefix (MockMvc tests use bare `/api/...`) | `backend/src/main/resources/application.yml` |
| Schema validation | `spring.jpa.hibernate.ddl-auto: validate` → every new entity **must match the Liquibase schema exactly** or the app fails at startup | `application.yml` |
| Entity conventions | `@GeneratedValue(strategy = GenerationType.UUID)`, Lombok `@Getter/@Setter/@Builder`, `Instant` timestamps with `@CreationTimestamp` / `@UpdateTimestamp` (*not* `@PreUpdate` as `copilot-instructions.md` states), JSON columns as `String` with `@JdbcTypeCode(SqlTypes.JSON)` + `columnDefinition = "jsonb"` | `workforce/entity/Allocation.java`, `workforce/entity/WorkflowRequest.java` |
| Service conventions | Class-level `@Transactional` (read methods `readOnly = true`), `WorkforceSecuritySupport.resolveCurrentUser()` from `SecurityContextHolder`, synchronous `AuditService.logWorkforceAction(...)` in the same transaction | `workforce/service/AllocationService.java`, `ProjectService.java` |
| Controller conventions | Thin controllers returning `ResponseEntity<DTO>`; `@Valid @RequestBody`; `@ParameterObject Pageable` on paged lists (projects, clients). **Workforce controllers use no `@PreAuthorize`** — authorisation is in services; `@EnableMethodSecurity` is on, so `@PreAuthorize` would work | `workforce/controller/*.java`, `config/SecurityConfig.java` |
| Pagination | `Page<T>` for projects/clients; **plain `List<T>`** for allocations, workflows, availability, bench (deviates from the "all lists paginated" rule in `copilot-instructions.md`). No max-page-size configuration found | `AllocationController.java`, `WorkforceController.java` |
| DTO/mapper | Lombok `@Data`/`@Builder` DTO classes (workforce) and MapStruct mappers (`AllocationMapper`, `WorkforceMapper`) | `workforce/dto/**`, `workforce/mapper/**` |
| Error handling | `GlobalExceptionHandler` maps: `ResourceNotFoundException`→404, `AccessDeniedException` (custom and Spring)→403, `DuplicateResourceException`→409, `IllegalStateException`→409, `IllegalArgumentException`→400, `AllocationConflictException`→400 with `fieldErrors` (`violatingDate`, `totalAllocationPct`, `capacityPct`), validation→400 with `fieldErrors`, everything else→500. Body: `{timestamp,status,error,message,path,fieldErrors[]}`. **No handler for optimistic/pessimistic locking or `DataIntegrityViolationException`** (they would surface as 500) | `exception/GlobalExceptionHandler.java`, `ApiErrorResponse.java` |
| Concurrency control | **None found**: no `@Version`, no `@Lock`, no `FOR UPDATE` anywhere in `backend/src/main/java` | repository-wide search |
| Tests | 3 backend test classes using `@SpringBootTest` + `MockMvc` + **Zonky embedded PostgreSQL**: `automation/Module01RegressionAutomationTest`, `automation/Module02AcceptanceAutomationTest`, `workforce/WorkforceAllocationIntegrationTest`; helpers `support/IntegrationTestSupport`, `support/TestSeedData` | `backend/src/test/java/**` |

### 2.3 Database architecture — VERIFIED

| Aspect | Finding | Evidence |
|---|---|---|
| Engine / tool | PostgreSQL, Liquibase **formatted SQL** files included from the master XML | `backend/src/main/resources/db/changelog/db.changelog-master.xml` |
| Last included changeset file | **`017-m2-audit-actions.sql`**. Files `001`–`017` exist; there are **two** `012-*` files (`012-m2-org-project.sql`, `012-m2-org-structure-seed.sql`) | master XML + directory listing |
| **`014` is taken** | `014-m2-engagement-skill.sql` (engagement skills + `integration_event_outbox`). The deferred staffing design referenced a `014-m2-staffing.sql` that **was never created** and must **not** be reused | directory listing; `docs/tasks/module-02/epic-05-staffing.md` |
| **Next free number** | **`018`** | master XML |
| Conventions | `--liquibase formatted sql`; `--changeset <author>:<n>` with sequential integers **per file** (M2 uses author `m2`); `--comment:`; mandatory `--rollback`; UUID PKs `gen_random_uuid()`; plain `TIMESTAMP`; enums as `VARCHAR` + `CHECK`; FK `fk_<child>_<parent>`, index `idx_<table>_<column>`; PK `pk_<table>` | `docs/db/liquibase-conventions.md`, `013-m2-allocation.sql`, `016-m2-governance-notify.sql` |
| Tables relevant to Module 03 | `employee` (+`contract_fte`, `workforce_type`), `employee_skill`, `skill`, `skill_category`, `knowledge_level` (ids 1–5, FK from skill-level columns), `validation_request(_item)`, `"user"` (role CHECK includes `PMO`, `HR_BUSINESS_PARTNER` since `011`), `project`, `client`, `allocation`, `allocation_history`, `allocation_comment`, `employee_workforce_profile`, `audit_log` (immutable; action CHECK extended in `017`), `notification` (type CHECK: `BENCH_ALERT`,`WORKFLOW`,`IDLE_ESCALATION`) | `001`, `003`, `011`–`017` |
| `allocation` constraints | `allocation_pct` `CHECK (>0 AND <=100)`, `chk_allocation_dates`, FKs to `employee`, `project`, `"user"` ×2. **No column linking an allocation to a staffing request.** | `013-m2-allocation.sql` |
| Seed data | **No `employee_skill` or `employee_workforce_profile` rows are seeded** by any changeset (search of `backend/src/main/resources/db/changelog`). Matching tests must create their own VALIDATED skill data | changelog search |

### 2.4 Authentication and authorization — VERIFIED

- JWT stateless auth (`security/JwtAuthFilter.java`, `JwtUtil.java`); `/api/auth/**` and Swagger are public, everything else under `/api/**` requires authentication (`config/SecurityConfig.java`).
- **Six roles** in `enums/UserRole.java`: `ADMIN`, `EMPLOYEE`, `LINE_MANAGER`, `HR`, `PMO`, `HR_BUSINESS_PARTNER`. Demo users: `admin`, `employee`, `manager`, `hr`, `pmo.user`, `hrbp.user` (password `password`; see `docs/automation/README.md`, `backend/src/test/.../TestSeedData.java`).
- `ScopeService` (`common/ScopeService.java`): `isOrgWide` = ADMIN/PMO/HR; LM scoped to direct reports; HRBP scoped to org units from `hr_bp_org_unit`; EMPLOYEE self only.
- `WorkforceSecuritySupport`: `canReadWorkforceCatalog` = ADMIN/PMO/HR/HRBP; `canWriteWorkforceCatalog` = ADMIN/PMO.
- `AllocationService` write rules: ADMIN/PMO unrestricted; LM direct reports only; HRBP own org units only; override of conflicts ADMIN/PMO only with mandatory reason.
- **Important gaps for Module 03:**
  - `GET /api/employees/{employeeId}/skills` is restricted to `ADMIN`, `HR`, `LINE_MANAGER` (`controller/EmployeeSkillController.java`) — **PMO cannot read employee skills through the Module 01 API**. Module 03 matching therefore needs a server-side read path and an explicit privacy decision ([decision 8](#decision-8)).
  - `AuditLogQueryService` only restricts EMPLOYEE and LINE_MANAGER; **PMO and HRBP are unfiltered** and `AuditLogController` has no role guard — they can read *all* audit rows via the API. Anything written to `audit_log` by Module 03 (e.g. exception notes) is readable by them. See [risk R-09](#13-risks-and-dependencies).

### 2.5 Existing functionality inventory

| Capability | Status | Where (VERIFIED in code) |
|---|---|---|
| Employee directory | **Implemented**. `GET /api/employees` blocks only the `EMPLOYEE` role; scoped for LM/HRBP. **Skill filters (`skillId`, `skillLevelMin`, `validationStatus`) are accepted but not applied — a `TODO` in `EmployeeService.buildSpecification`** | `service/EmployeeService.java` |
| Skill catalog | **Implemented** (read open to authenticated users; writes ADMIN) | `controller/SkillController.java`, `service/SkillService.java` |
| Employee skills + validation workflow | **Implemented**. `VALIDATED` + `managerValidatedLevel` are set only via `ValidationRequestService.approve...` (level mandatory on approval). Skill-matrix Excel import stores rows as `DRAFT` and may set `managerValidatedLevel` without validating | `service/ValidationRequestService.java`, `service/ImportService.java` (≈L700–745) |
| Project management | **Implemented** (`ProjectController/Service`, status `ACTIVE`/`PIPELINE`/`CLOSED`; allocatable = ACTIVE or PIPELINE) | `workforce/**/Project*` |
| Allocation | **Implemented**: CRUD, `end`, comments, history, conflict detection with ADMIN/PMO override, audit | `workforce/service/AllocationService.java`, `ConflictDetectionService.java` |
| Availability | **Implemented, point-in-time only**: `AvailabilityService.computeForEmployee(employeeId, date)` / `computeForAllEmployees(date, orgUnit, minAvailablePct)`; `available_pct = contract_fte*100 − Σ allocation_pct of allocations active on that date`. **No date-range availability API exists.** `loadScopedEmployees`, `loadAllocationsByEmployee`, `toAvailabilityDto` are *package-private* (same package `workforce.service`) | `workforce/service/AvailabilityService.java` |
| Bench | **Implemented** (`BenchService`, `/api/workforce/bench`, `/summary`) | `workforce/service/BenchService.java` |
| Seniority | **Partially available**: `employee_workforce_profile.seniority_code` is a **free-text** `VARCHAR(100)`, written only by `WorkforceImportService`; `EmployeeWorkforceProfileRepository` has **no query methods** | `workforce/entity/EmployeeWorkforceProfile.java`, `workforce/repository/EmployeeWorkforceProfileRepository.java` |
| Governance workflows / notifications | **Implemented** (`WorkflowService` already calls `AllocationService` — precedent for service-to-service reuse) | `workforce/service/WorkflowService.java` |
| Leave / capacity forecast | **Not implemented** (no table, entity or API) — availability ignores leave | search; `docs/tasks/module-02/epic-07-leave-capacity.md` |
| **Staffing requests / candidates / matching** | **Not implemented** (documentation only) | `docs/tasks/module-02/epic-05-staffing.md`, `optimal-spec.md` §5.1/§7 |

### 2.6 Reusable components and services

See [Appendix B](#appendix-b--existing-code-reuse-map) for the full map. Headline reuse:

- **Backend:** `AllocationService.create` (single entry point for allocations), `ConflictDetectionService`, `AvailabilityService` helpers, `ScopeService`, `WorkforceSecuritySupport`, `AuditService.logWorkforceAction`, `GlobalExceptionHandler`, `WorkforceMapper`/MapStruct patterns, `ProjectService`/`ProjectRepository` for project validation.
- **Frontend:** `DataTable`, `StatusChip`, `WorkforcePageHeader`, `SkillPickerDialog`/`LevelSelect`/`DateField`/`CommentField`, `ConfirmDialog`, `useProjects`/`useProject`, `useSkills`, `parseAllocationConflict`, `useCreateAllocation` patterns, `ProtectedRoute`, MSW + `renderWithProviders` test setup (`frontend/src/test/renderWithProviders.tsx`).

### 2.7 Existing limitations and technical dependencies

| # | Limitation / dependency | Impact on Module 03 |
|---|---|---|
| L1 | Availability is **single-date**; request spans a **date range** | Need a range-based computation (PROPOSED: sweep over allocation change points; open-ended horizon default 365 days to match `ConflictDetectionService.DEFAULT_OPEN_ENDED_HORIZON_DAYS`) |
| L2 | No leave data | Availability may overstate capacity ([R-02](#13-risks-and-dependencies)) |
| L3 | Skill validation data may be sparse; no seeded skills; import creates `DRAFT` rows | Matching can legitimately return few/no candidates; tests must build data |
| L4 | `seniority_code` is free text, no canonical ordering | Seniority match can only be exact/unknown unless a mapping is supplied ([decision 4/5](#15-stakeholder-decisions)) |
| L5 | PMO cannot read employee skills through the M1 API | Matching must run server-side; privacy decision required |
| L6 | `AllocationService.create` takes the **current user from the security context** | Accept must run inside the authenticated request thread/transaction (no async/scheduler) |
| L7 | `allocation` has no link to a request | Link via new `staffing_candidate.allocation_id` (PROPOSED) — **no change to `allocation`** |
| L8 | No locking anywhere | Overfill prevention must be added deliberately (row lock) |
| L9 | `GlobalExceptionHandler` has no locking/integrity handlers | Add 409 mapping (small, PROPOSED edit to an existing file) |
| L10 | `AuditAction` enum has no `CANCEL`/`ACCEPT` | Reuse existing values or extend (decision 8) |
| L11 | Audit API unfiltered for PMO/HRBP | Do not put sensitive free text into audit JSON without a decision |
| L12 | Workforce list endpoints are unpaginated | Module 03 lists should be paginated (aligned with `ProjectController`) |
| L13 | `notification.type` CHECK has no staffing type | Notifications out of scope for first release unless decided (decision 8) |

### 2.8 Module 02 acceptance status — NOT VERIFIED

`docs/tasks/module-02/epic-09-deploy.md` still has **all acceptance boxes unchecked** (AC1–AC23, M1 regression list, deploy items, route list including the absent `/workforce/allocations`). Root `README.md` still describes Module 02 as *planned*. The code contains Module 02, and `docs/automation/README.md` describes automated coverage (`Module02AcceptanceAutomationTest` etc.), but **no test was executed during this inspection**.

**Implication:** Phase 1 must establish a green baseline (run the existing backend, frontend and E2E suites) before Module 03 changes land, so regressions can be attributed correctly.

### 2.9 Documentation drift implementers must know

| Source | Says | Reality (VERIFIED) |
|---|---|---|
| `.github/copilot-instructions.md` | "Next migration file is `007-xxx.sql`" | Next is **`018`** |
| same | Roles: `ADMIN, EMPLOYEE, LINE_MANAGER, HR` | Six roles incl. `PMO`, `HR_BUSINESS_PARTNER` |
| same | "`updated_at` via JPA `@PreUpdate`" | Entities use `@UpdateTimestamp` |
| same | "JWT in memory only, never sessionStorage" | `authStore.ts` persists to `sessionStorage` |
| same | Error body `{error,message,status}` | `ApiErrorResponse` has `timestamp,status,error,message,path,fieldErrors` |
| `docs/tasks/module-02/epic-05-staffing.md` | create `014-m2-staffing.sql` | `014` is `014-m2-engagement-skill.sql`; next is `018` |
| `docs/tasks/module-02/m2-data-model.md` | changeset plan 011–016 | Also `017-m2-audit-actions.sql` exists |
| Root `README.md` | Module 02 "planned" | Module 02 code is present |
| `docs/tasks/module-02/epic-09-deploy.md` | `/workforce/allocations` route | Not in `AppRouter.tsx` |
| `docs/automation/README.md` | "Epics 05 (staffing)… not implemented" | Still true for staffing — update when Module 03 ships |
| `docs/api/openapi.yaml` | M2 "summary" only | Only a handful of M2 paths are documented (allocations list/create, bench, availability, workflows, notifications, import mapping, workday sync) |

---

## 3. Module 03 Scope

### 3.1 In scope

| Area | Scope (all **PROVISIONAL** until stakeholders confirm — see [section 15](#15-stakeholder-decisions)) |
|---|---|
| **Staffing request management** | Create, view, list/filter, update, cancel a request for an existing project. Fields (from brief + `optimal-spec.md` §7): project, requested role, number of resources, seniority, date range, notes, plus **PROPOSED** `allocation_pct` (required because `allocation.allocation_pct` is mandatory) and optional `range_code` (present in `optimal-spec.md`, absent from the brief — decision 4). |
| **Requested skills** | Per request: skill (Module 01 catalog), required level (1–5, `knowledge_level`), mandatory/preferred flag, scoring weight. |
| **Candidate matching** | On-demand, read-only computation over **active** employees using **validated** Module 01 skills; returns match %, matched/missing skills, availability %, seniority status, recommended flag. Not persisted until shortlisted. |
| **Candidate shortlisting** | Persist a candidate on the request (snapshot of match at shortlist time); below-threshold candidates require an exception note. |
| **Candidate outcomes** | `PENDING`, `NEEDS_FOLLOW_UP`, `ACCEPTED`, `REJECTED` with validated transitions. |
| **Allocation integration** | Accepting a candidate creates the allocation **through `AllocationService.create`**, links it to the candidate, and updates the request fill state atomically. |
| **Staffing progress tracking** | Derived fill state (none / partial / complete), accepted-vs-requested headcount, request status; list and dashboard views. |
| **Change history** | At minimum, audit via existing `AuditService`; dedicated candidate history is **conditional** on decision 8. |

### 3.2 Explicitly out of scope

| Out of scope | Reason / note |
|---|---|
| **CV management** (upload, storage, generation, sending CVs) | Brief §3: CV exchange stays outside the app. (Downstream CV generation is an M05 concern.) |
| **Interview management** (scheduling, feedback, HRBP interview coordination) | Brief §3 and `epic-05-staffing.md` technical notes: only the *result* is recorded. |
| Full recruitment / ATS workflow, offers, external candidates | Not in brief |
| **Leave requests and leave-based capacity forecasting** | Deferred with Module 02 Epic 07; no data exists |
| Any write to Module 01 skill tables | Spec §8.1 ownership rule; Module 03 is read-only on M1 |
| Pre-approval workflow for requests (approval states) | Only if decision 2 says so (OQ-02 in `optimal-spec.md` §13) |
| Notifications / emails for staffing events | Unless decision 8 adds them (requires `notification.type` CHECK + enum change) |
| Budget, location, priority fields | Not in brief; decision 4 may add them |
| Automatic candidate assignment / ranking ML / AI matching | Not requested |
| Reopening `FILLED` requests, ending allocations from the staffing UI | Decision 3; allocation end remains in the existing allocation flow |

---
## 4. Functional Requirements

**Conventions.** Priorities: **P0** = release-blocking, **P1** = required for a usable release but can follow P0, **P2** = nice-to-have. All requirements below are **PROPOSED** (derived from the brief and the deferred Epic 05 design); their *behaviour* is **PROVISIONAL** where it depends on a decision in [section 15](#15-stakeholder-decisions). All endpoint paths are **PROPOSED** (full list in [section 8.9](#89-proposed-rest-endpoints)). All class/file names tagged "PROPOSED" do not exist yet.

Requirement IDs `M03-FR-001` … `M03-FR-013` follow the list given in the planning request; `M03-FR-014` … `M03-FR-017` were **added by this planner** because the brief needs them (list/view, dashboard, history, RBAC enforcement).

### M03-FR-001 — Create staffing request
- **Description:** A PMO/Admin user creates a staffing request for an existing, allocatable project with role, number of resources, allocation %, seniority, date range, notes and ≥1 requested skill (see FR-004). The request starts `OPEN` and is immediately visible; there is no approval gate (confirmed D1/D2).
- **Priority:** P0
- **Dependencies:** Phase 2 schema; Module 02 `project`; FR-004; FR-017.
- **Acceptance criteria:**
  1. `POST /api/staffing-requests` (PROPOSED) with valid body returns `201` and the stored request (`status=OPEN`, `filledCount=0`).
  2. Rejected with `400` + `fieldErrors` when: project missing/unknown/`CLOSED`; `requestedRole` blank; `numberOfResources < 1`; `allocationPct` outside 1–100; `startDate` missing; `endDate < startDate`; no skills; duplicate skill in the list.
  3. `403` for every role except ADMIN and PMO (provisional); enforced in the backend.
  4. An `audit_log` entry (`entityName=StaffingRequest`, action `CREATE`) is written in the same transaction.
- **Frontend:** `StaffingRequestFormPage` (PROPOSED), `RequestSkillsEditor` (PROPOSED), project autocomplete reusing `useProjects`.
- **Backend:** `StaffingRequestController`, `StaffingRequestService.create`, `StaffingRequestRepository`, `StaffingMapper`, DTO `StaffingRequestRequestDto` (all PROPOSED).
- **Testing:** unit (validation, state init); integration (201/400/403 matrix, audit row); migration (constraints reject bad rows); frontend (form validation, submit, error rendering); E2E (create request).

### M03-FR-002 — Update staffing request
- **Description:** PMO/Admin edits an `OPEN` request. Restrictions (confirmed D3): only `OPEN` requests are editable; `numberOfResources` cannot drop below the accepted count; `projectId` cannot change once any candidate exists; changing skills/dates after candidates exist marks existing candidate snapshots as *stale* in the UI (snapshots themselves are never rewritten).
- **Priority:** P0
- **Dependencies:** FR-001, FR-004, FR-012.
- **Acceptance criteria:**
  1. `PUT /api/staffing-requests/{id}` (PROPOSED) updates fields and returns `200`.
  2. `409` when the request is `FILLED` or `CANCELLED`; `409`/`400` when `numberOfResources < acceptedCount`.
  3. Changing project with candidates present is rejected (`409`).
  4. Audit entry `UPDATE` with old/new snapshot is written.
  5. Unknown id → `404`; non-authorised role → `403`.
- **Frontend:** `StaffingRequestFormPage` in edit mode; stale-snapshot banner on `StaffingRequestDetailPage` (PROPOSED).
- **Backend:** `StaffingRequestService.update` (row locked `FOR UPDATE`, see FR-013).
- **Testing:** unit (edit guards); integration (restriction matrix, concurrent update vs accept); frontend (disabled fields when restricted).

### M03-FR-003 — Cancel staffing request
- **Description:** PMO/Admin cancels an `OPEN` or `IN_PROGRESS` request with a mandatory reason. Cancelled requests are read-only history. Existing accepted candidates/allocations are **not** touched (confirmed D3).
- **Priority:** P0
- **Dependencies:** FR-001.
- **Acceptance criteria:**
  1. `POST /api/staffing-requests/{id}/cancel` (PROPOSED) with `{reason}` returns `200`, status `CANCELLED`, `cancelledAt/By` set.
  2. Blank reason → `400`. Already `CANCELLED` or `FILLED` → `409`.
  3. After cancel, shortlist/outcome/accept endpoints return `409`.
  4. Response lists any already-accepted candidates (warning), audit `CLOSE` (or agreed action) written.
- **Frontend:** `ConfirmDialog`-based cancel dialog with reason field on `StaffingRequestDetailPage`.
- **Backend:** `StaffingRequestService.cancel`.
- **Testing:** unit (transition guards); integration (409 paths, post-cancel mutations blocked); E2E (cancel from detail page).

### M03-FR-004 — Define required skills
- **Description:** Each request carries ≥1 requested skill: catalog `skill_id`, `required_level` (1–5), `mandatory` flag, `weight`. Only **ACTIVE** catalog skills are selectable; the same skill cannot appear twice. Weight is 2 for mandatory and 1 for preferred skills (confirmed D5); users cannot edit it. Skills are replaced as a set on create/update.
- **Priority:** P0
- **Dependencies:** Module 01 `skill`, `knowledge_level`.
- **Acceptance criteria:**
  1. Unknown/inactive `skillId` → `400` (message includes the id, mirroring `EngagementSkillService`'s "Skill not found in catalog" pattern).
  2. `requiredLevel` outside 1–5 → `400`; duplicates → `400`; empty list → `400`.
  3. Response returns skill name/category, level, flag, weight.
  4. Free-text skills are impossible (id-only contract).
- **Frontend:** `RequestSkillsEditor` (PROPOSED) built on `SkillPickerDialog`/`LevelSelect`; mandatory toggle; weight shown read-only until decision 5.
- **Backend:** `StaffingRequestSkill` entity/repository, validation in `StaffingRequestService`.
- **Testing:** unit (validator); integration (invalid skill 400); frontend (add/remove/duplicate guard).

### M03-FR-005 — Match employees
- **Description:** For a request, compute a ranked list of candidate employees on demand. Eligible = **ACTIVE** employees (PROVISIONAL), scored only on **VALIDATED** Module 01 skills. Output per employee: match %, recommended flag, matched skills, missing skills, below-level skills, availability, seniority status, `alreadyShortlisted`.
- **Priority:** P0
- **Dependencies:** FR-004, FR-006, FR-007; Module 01 data; Module 02 allocations.
- **Acceptance criteria:**
  1. `GET /api/staffing-requests/{id}/matches` (PROPOSED) returns a paginated, sorted list (match % desc → availability desc → name asc).
  2. Non-active employees never appear; only `VALIDATED` skills with a non-null `managerValidatedLevel` count; `DRAFT/SUBMITTED/REJECTED/NEEDS_CLARIFICATION/ARCHIVED` never count.
  3. Matching is read-only and does not write to Module 01 tables.
  4. Query-count budget: no per-employee N+1 (single bulk load of skills and allocations).
  5. Allowed for ADMIN/PMO only (confirmed D7).
- **Frontend:** `StaffingCandidatesPage`, `CandidateMatchCard` (PROPOSED).
- **Backend:** `CandidateMatchingService`, read-only `ValidatedSkillReadRepository` (new, workforce package), `StaffingAvailabilityCalculator`.
- **Testing:** unit (table-driven scoring, eligibility filters, sort/tie-break); integration (seeded validated/unvalidated skills, performance guard); RBAC.

### M03-FR-006 — Calculate matching percentage
- **Description:** `matchPct = matchedPoints / totalRequestedPoints × 100` (confirmed D5). Points per skill = its `weight` (mandatory=2, preferred=1). A skill is *matched* if the employee has it `VALIDATED` at validated level ≥ `required_level` (binary). `Recommended = matchPct ≥ 80` and no mandatory skill is missing; recommendation is advisory, never a hard filter.
- **Priority:** P0
- **Dependencies:** FR-004.
- **Acceptance criteria:** (all PROVISIONAL)
  1. Request {A mandatory, B mandatory, C preferred} (total 5): employee with A,C → 3/5 = **60.00%**; with A,B → **80.00%** → recommended; with A,B,C → **100.00%**.
  2. Employee with skill A below required level → A listed under `belowLevelSkills`, contributes 0 points.
  3. Result rounded to 2 decimals (HALF_UP); total points is never 0 (validated at request creation).
  4. Threshold/points read from configuration, not hard-coded literals scattered in code.
  5. Missing-mandatory-skill flag (`missingMandatory=true`) is returned regardless of score; whether it blocks "Recommended" is **PENDING** (decision 5).
- **Frontend:** `MatchBadge`/recommended badge, matched (green) / missing (red) / below-level (amber) skill chips.
- **Backend:** `CandidateMatchingService` scoring function (pure, side-effect-free) + `StaffingProperties` (PROPOSED `@ConfigurationProperties`).
- **Testing:** exhaustive unit tests (boundaries 79.99/80.00, zero matches, weights, below-level, rounding).

### M03-FR-007 — Calculate availability
- **Description:** For each candidate compute availability over the **request date range** (confirmed D6): `availabilityPct = min over days in [start, end] of (capacityPct − Σ allocation_pct of allocations active that day)`, where capacity = `contract_fte × 100`. Open-ended request → horizon of 365 days from start (consistent with `ConflictDetectionService`). Also return `availabilityAtStartPct` and `fitsRequestedAllocation` (`availabilityPct ≥ request.allocationPct`). Includes future (`IN_PIPELINE`) allocations. Leave is **not** represented; warn without excluding candidates.
- **Priority:** P0
- **Dependencies:** Module 02 `allocation`, `employee.contract_fte`.
- **Acceptance criteria:**
  1. Employee 100% capacity with an 80% allocation starting mid-range → `availabilityAtStartPct=100`, `availabilityPct=20`.
  2. Allocation ended before the range start does not reduce availability.
  3. 0.8 FTE employee → capacity 80.
  4. Result consistent with `ConflictDetectionService` for the same window (property test: `fitsRequestedAllocation=true` ⇒ `ConflictDetectionService.check` would not throw for that pct).
  5. Computation uses bulk-loaded allocations (no per-day or per-employee queries).
- **Frontend:** availability column/bar with "at start" tooltip; warning chip when `fitsRequestedAllocation=false`.
- **Backend:** `StaffingAvailabilityCalculator` (PROPOSED) using `AllocationRepository.findInDateRange`, `AllocationLifecycleSupport.isActiveOnDate`, `AvailabilityService.computeCapacityPct` (package-private — see [section 8](#8-backend-implementation-plan)).
- **Testing:** unit (sweep algorithm vs brute-force day loop); integration (seeded allocations); regression guard vs `ConflictDetectionService`.

### M03-FR-008 — Shortlist candidates
- **Description:** PMO/Admin adds an employee to a request's shortlist. The match result at that moment is **snapshotted** on the candidate (`match_percentage`, `recommended`, `availability_pct`, matched/missing skills JSON). Candidates with `recommended=false` require a non-blank **exception note**. One candidate per (request, employee). New candidates start `PENDING`.
- **Priority:** P0
- **Dependencies:** FR-005, FR-006, FR-007, FR-017.
- **Acceptance criteria:**
  1. `POST /api/staffing-requests/{id}/candidates` (PROPOSED) with `{employeeId, exceptionNote?}` → `201`.
  2. Below-threshold + blank note → `400`; recommended + note → accepted (note stored).
  3. Duplicate employee on the same request → `409`.
  4. Non-active/unknown employee → `400/404`; request outside `OPEN`/`IN_PROGRESS` → `409`.
  5. Backend recomputes the match server-side; client-supplied scores are ignored.
  6. Audit `CREATE` entry written (exception note handling per decision 8 / risk R-09).
- **Frontend:** "Add to shortlist" action, `ExceptionNoteDialog` (PROPOSED) when below threshold, shortlisted badge.
- **Backend:** `StaffingCandidateService.addCandidate`, `StaffingCandidate` entity.
- **Testing:** unit (note rule); integration (duplicate, state guards, server-side recompute); DB constraint test (`recommended OR note`).

### M03-FR-009 — Record candidate outcomes
- **Description:** PMO/Admin sets the outcome: `PENDING`, `NEEDS_FOLLOW_UP`, `REJECTED` through the outcome endpoint; `ACCEPTED` only through FR-010. Transition rules in [section 6.3](#63-candidate-lifecycle).
- **Priority:** P0
- **Dependencies:** FR-008.
- **Acceptance criteria:**
  1. `PUT /api/staffing-requests/{id}/candidates/{candidateId}/outcome` (PROPOSED) with `{outcome, note}`.
  2. Setting `ACCEPTED` here is rejected (`400`) — acceptance must go through the accept endpoint.
  3. Illegal transitions (e.g. from `ACCEPTED`) → `409`; `REJECTED` requires a note (PROPOSED).
  4. `outcomeChangedAt/By` updated; history/audit written.
  5. Request outside `OPEN`/`IN_PROGRESS` → `409`.
- **Frontend:** `CandidateOutcomeDialog` and outcome chip (extend `StatusChip` colour map).
- **Backend:** `StaffingCandidateService.updateOutcome`, transition table in an enum method.
- **Testing:** unit (full transition matrix); integration (409s, history); frontend (menu shows only legal actions).

### M03-FR-010 — Accept candidates
- **Description:** Accepting a candidate records outcome `ACCEPTED` **and** creates the allocation in one atomic operation (confirmed D7). The UI pre-fills employee, project, role, %, dates from the request and lets the user adjust before confirming.
- **Priority:** P0
- **Dependencies:** FR-008, FR-011, FR-013.
- **Acceptance criteria:**
  1. `POST /api/staffing-requests/{id}/candidates/{candidateId}/accept` (PROPOSED) with allocation fields (`allocationPct`, `startDate`, `endDate`, `roleName`, `comment`, `override`, `reason`).
  2. Success: `201`/`200` with candidate (`ACCEPTED`, `allocationId`) and updated request fill state.
  3. If the request is already complete or not `IN_PROGRESS` → `409`, nothing changes.
  4. Candidate already `ACCEPTED` → `409` (idempotency: no second allocation).
  5. Any failure (conflict, validation, constraint) rolls back both the allocation and the candidate/request changes.
- **Frontend:** `AcceptCandidateDialog` (PROPOSED) pre-filled; reuses `parseAllocationConflict` and the ADMIN/PMO override pattern of `AllocationCreateDialog`.
- **Backend:** `StaffingCandidateService.accept` (single `@Transactional`), calls `AllocationService.create`.
- **Testing:** integration (happy path, conflict w/o override → 400 and no state change, override → `overrideFlag=true`, concurrent last-slot accept), E2E.

### M03-FR-011 — Integrate with allocation
- **Description:** Allocation creation is delegated to the **existing** `AllocationService.create(AllocationRequestDto)` — no copy of its validation, conflict detection, history, audit or override rules. The candidate stores `allocation_id`. Module 02 tables are **not** altered.
- **Priority:** P0
- **Dependencies:** `AllocationService`, `ConflictDetectionService`.
- **Acceptance criteria:**
  1. Created allocation appears in `GET /api/projects/{id}/allocations`, in availability/bench calculations, and in allocation history/audit exactly as a manually created one.
  2. Conflict without override → `400` with `violatingDate`, `totalAllocationPct`, `capacityPct` (`fieldErrors`) and **no** candidate/request mutation.
  3. Override honoured only for ADMIN/PMO with mandatory reason (existing rule).
  4. `staffing_candidate.allocation_id` is unique (one allocation ↔ one candidate).
  5. Grep guard: no new code duplicates conflict/pct/date validation from `AllocationService`.
- **Frontend:** accept dialog; link from candidate row to the project detail allocation.
- **Backend:** see [section 8.6](#86-allocation-integration).
- **Testing:** integration + Module 02 regression suites (`Module02AcceptanceAutomationTest`, `WorkforceAllocationIntegrationTest`).

### M03-FR-012 — Track partial staffing
- **Description:** `acceptedCount` (= candidates `ACCEPTED` with an allocation) vs `numberOfResources`. `0 < accepted < requested` ⇒ **partial** (derived `fillState=PARTIAL`; request remains `IN_PROGRESS`). The count is **derived**, never a free-standing counter (PROPOSED, avoids drift).
- **Priority:** P0
- **Dependencies:** FR-010.
- **Acceptance criteria:**
  1. Request for 3 with 1 accepted → `acceptedCount=1`, `remainingCount=2`, `fillState=PARTIAL`, status `IN_PROGRESS`.
  2. List and detail responses expose `acceptedCount`, `remainingCount`, `fillState`.
  3. Dashboard counts partially filled requests.
- **Frontend:** `FillProgress` (PROPOSED) progress indicator (e.g. 1/3) in list/detail.
- **Backend:** derived count query/projection in `StaffingRequestService` / `StaffingCandidateRepository.countByRequestIdAndOutcome`.
- **Testing:** unit/integration across N=1,2,3 with sequential accepts.

### M03-FR-013 — Track complete staffing
- **Description:** When `acceptedCount == numberOfResources` the request automatically becomes `FILLED` in the same transaction as the final acceptance. Further accepts are blocked (**no overfilling**), including under concurrency (row lock on the request).
- **Priority:** P0
- **Dependencies:** FR-010, FR-012.
- **Acceptance criteria:**
  1. Last acceptance sets `status=FILLED`, `filledAt`, audit entry.
  2. Accepting beyond the count → `409`; nothing persisted.
  3. Two simultaneous accepts for the last slot → exactly one succeeds (integration test with two threads).
  4. `FILLED` requests are read-only; reopen is **not** provided (confirmed D3).
- **Frontend:** status chip `FILLED`; accept buttons disabled with explanatory tooltip.
- **Backend:** `StaffingRequestRepository.findByIdForUpdate` (`PESSIMISTIC_WRITE`) used by `accept`.
- **Testing:** concurrency integration test; DB check on accepted⇒allocation constraint.

### M03-FR-014 — List, view and filter requests *(added)*
- **Description:** Paginated list with filters (status, project, fill state, text search on role/project, date overlap) and a detail view with skills, fill progress and shortlist.
- **Priority:** P0
- **Dependencies:** FR-001.
- **Acceptance criteria:** `GET /api/staffing-requests` returns `Page<…>` (default size 20, max 100 enforced), sortable by allowed fields (invalid sort → `400` via existing `PropertyReferenceException` handler); detail returns skills + counts.
- **Frontend:** `StaffingRequestListPage`, `StaffingRequestDetailPage` using `DataTable` pagination.
- **Backend:** `StaffingRequestService.findAll` with `Specification`, `JpaSpecificationExecutor`.
- **Testing:** integration (filters/paging/sort), frontend (filters, empty/loading/error states).

### M03-FR-015 — Staffing dashboard summary *(added)*
- **Description:** Summary counts: open, partially filled, filled, cancelled requests; total open headcount gap; requests starting within N days with no accepted candidate.
- **Priority:** P1
- **Dependencies:** FR-012.
- **Acceptance criteria:** `GET /api/staffing-requests/summary` (PROPOSED) returns counts consistent with the list endpoint for the same data.
- **Frontend:** `StaffingDashboardPage` (PROPOSED) following `Workforce/Dashboard` card pattern; link from existing workforce dashboard.
- **Backend:** aggregate queries in `StaffingRequestService.summary`.
- **Testing:** integration (counts vs list), frontend render.

### M03-FR-016 — Audit and change history *(added)*
- **Description:** Every create/update/cancel/shortlist/outcome/accept is audited with actor, time, old/new values. Minimum: existing `audit_log` through `AuditService`. A dedicated append-only `staffing_candidate_history` and history endpoint are **conditional** on decision 8.
- **Priority:** P1
- **Dependencies:** all write FRs.
- **Acceptance criteria:** audit row per mutation in the same transaction; audit/history tables never updated or deleted; exception notes handled per decision 8.
- **Frontend:** history panel on detail page (only if history endpoint is built).
- **Backend:** `AuditService.logWorkforceAction`; optional `StaffingCandidateHistory`.
- **Testing:** integration (row presence/content, rollback leaves no audit row), immutability check.

### M03-FR-017 — Backend RBAC enforcement and candidate data protection *(added)*
- **Description:** All staffing endpoints are enforced server-side (controller `@PreAuthorize` + service check). Candidate details (names, validated skill levels, availability, exception notes) are visible only to ADMIN/PMO (confirmed D7/D8).
- **Priority:** P0
- **Dependencies:** none (cross-cutting).
- **Acceptance criteria:** role × endpoint matrix test returns `403` for every non-authorised role including a *valid token for a low-privilege user*; no endpoint leaks candidate data to EMPLOYEE/LM/HR/HRBP; UI hiding is not relied upon.
- **Frontend:** `ProtectedRoute allowedRoles`, sidebar `visibleFor`.
- **Backend:** `StaffingSecuritySupport` (PROPOSED), `@PreAuthorize("hasAnyRole('ADMIN','PMO')")`.
- **Testing:** parametrised RBAC integration test; frontend route-smoke for forbidden roles.

---

## 5. Business Rules

> **Nothing in this table is a confirmed requirement.** All rules are **PROVISIONAL** (taken from `docs/tasks/module-03/README.md` §4–§5, `docs/tasks/module-02/epic-05-staffing.md`, `optimal-spec.md` §5.1) or **PROPOSED** by this planner, unless explicitly stated. Every rule that depends on an open question links to its decision.

| ID | Rule | Status | Decision link | Config key (PROPOSED) |
|---|---|---|---|---|
| M03-BR-001 | Mandatory requested skill is worth **2 points** | CONFIRMED | [D5](#decision-5) | — |
| M03-BR-002 | Preferred requested skill is worth **1 point** | CONFIRMED | [D5](#decision-5) | — |
| M03-BR-003 | Per-skill `weight` is stored and is not user-editable | CONFIRMED | [D5](#decision-5) | — |
| M03-BR-004 | `matchPct = matchedPoints / totalRequestedPoints × 100`, rounded to 2 decimals | CONFIRMED | [D5](#decision-5) | — |
| M03-BR-005 | A skill is matched when the employee's **validated** level ≥ `required_level`; below-level skills score 0 but are reported separately | CONFIRMED | [D5](#decision-5) | — |
| M03-BR-006 | **Recommended** when `matchPct ≥ 80` and no mandatory skill is missing. Advisory badge only — never a hard filter | CONFIRMED | [D5](#decision-5) | — |
| M03-BR-007 | A missing **mandatory** skill blocks "Recommended" regardless of score; API returns `missingMandatory=true` | CONFIRMED | [D5](#decision-5) | — |
| M03-BR-008 | Order results by `matchPct` desc, then `availabilityPct` desc. Deterministic tie-break by last name, first name, employee id | PROVISIONAL (tie-break PROPOSED) | [D5](#decision-5), [D6](#decision-6) | — |
| M03-BR-009 | Only **active** employees (`employmentStatus = ACTIVE`) are eligible. Workforce types `EMPLOYEE/B2B/SUPPLIER` all eligible, consistent with `AvailabilityService` | PROVISIONAL (workforce-type scope PROPOSED) | [D6](#decision-6) | — |
| M03-BR-010 | Use only **validated Module 01 skills**: `employee_skill.validation_status = VALIDATED`, level = `manager_validated_level`; catalog skill must be `ACTIVE`. Self-assessed, draft and unvalidated data are ignored | PROVISIONAL | [D5](#decision-5) | — |
| M03-BR-011 | Use **Module 02 availability**, computed over the request date range as the *minimum* daily availability and show at-start availability; count future allocations; open-ended ⇒ 365-day horizon; leave not represented; warn without excluding | CONFIRMED | [D6](#decision-6) | — |
| M03-BR-012 | Candidates who are not recommended may be shortlisted **only with a non-blank exception note** (minimum length PROPOSED = 10 chars). Only ADMIN/PMO may do so | PROVISIONAL | [D7](#decision-7) | — |
| M03-BR-013 | **No overfilling**: `acceptedCount ≤ numberOfResources` always; enforced by row lock + DB constraints; auto `FILLED` when equal | CONFIRMED | [D3](#decision-3) | — |
| M03-BR-014 | Allocations are created **only** via `AllocationService.create`; conflict, override, validation, history and audit rules are inherited | CONFIRMED | [D7](#decision-7) | — |
| M03-BR-015 | Cancellation requires a non-blank reason; cancelled requests are read-only; allocations already created are not touched | PROPOSED | [D3](#decision-3) | — |
| M03-BR-016 | Only `OPEN` requests can be edited; `OPEN` and `IN_PROGRESS` requests can be shortlisted and have outcomes changed. `FILLED` cannot be reopened | CONFIRMED | [D2](#decision-2), [D3](#decision-3) | — |
| M03-BR-017 | New request is `OPEN`; no approval state; first shortlist moves it to `IN_PROGRESS` | CONFIRMED | [D1](#decision-1), [D2](#decision-2) | — |
| M03-BR-018 | One candidate row per (request, employee) | PROPOSED | — | — |
| M03-BR-019 | Accepting a candidate atomically records the outcome **and** creates the allocation | CONFIRMED | [D7](#decision-7) | — |
| M03-BR-020 | Seniority is **informational** (exact / different / unknown) and does not affect the score; seniority codes are free text without ordering | CONFIRMED | [D4](#decision-4), [D5](#decision-5) | — |
| M03-BR-021 | Required `allocation_pct` per resource is part of the request because allocations require it | CONFIRMED | [D4](#decision-4) | — |
| M03-BR-022 | Shortlisting stores a **snapshot** of the match; later skill/allocation changes do not rewrite it | PROPOSED | [D8](#decision-8) | — |
| M03-BR-023 | Matching exposes validated levels of employees only to ADMIN/PMO; unvalidated data and comments are never exposed | CONFIRMED | [D8](#decision-8) | — |

**Worked example (PROVISIONAL rules).** Request skills: Java (mandatory, L3), Spring Boot (mandatory, L3), Docker (preferred, L2) → total = 2+2+1 = 5 points.

| Employee | Validated skills | Matched points | Match % | Recommended |
|---|---|---|---|---|
| Ann | Java L4, Spring Boot L3, Docker L2 | 5 | 100.00 | yes |
| Bob | Java L3, Spring Boot L3 | 4 | 80.00 | yes |
| Cy | Java L3, Docker L3 | 3 | 60.00 | no (needs exception note to shortlist) |
| Dee | Java L2 (below level), Spring Boot L3 | 2 | 40.00 | no; Java reported as below-level |

---

## 6. Request and Candidate Lifecycles

> Confirmed on 2026-12-03: request statuses are `OPEN`, `IN_PROGRESS`, `FILLED`, and `CANCELLED`. The first shortlist action moves a request to `IN_PROGRESS`; filling and cancellation are terminal.

### 6.1 Request lifecycle

```mermaid
stateDiagram-v2
    [*] --> OPEN : create
    OPEN --> IN_PROGRESS : first candidate shortlisted
    IN_PROGRESS --> FILLED : last slot accepted - automatic
    OPEN --> CANCELLED : cancel with reason
    IN_PROGRESS --> CANCELLED : cancel with reason
    FILLED --> [*]
    CANCELLED --> [*]
    note right of IN_PROGRESS
        Partial staffing is derived from acceptedCount.
        The request remains IN_PROGRESS until filled or cancelled.
    end note
```

### 6.2 Request transitions, validation and restrictions

| From | To | Trigger / actor | Validation | Side effects |
|---|---|---|---|---|
| *(none)* | `OPEN` | PMO/Admin creates (FR-001) | See FR-001 criteria | Audit `CREATE` |
| `OPEN` | `IN_PROGRESS` | PMO/Admin shortlists the first candidate | Candidate is valid and not already shortlisted | Candidate is created; audit `CREATE` |
| `IN_PROGRESS` | `IN_PROGRESS` (partial) | Candidate accepted, `accepted < requested` | See FR-010 | `fillState=PARTIAL`; audit on candidate |
| `IN_PROGRESS` | `FILLED` | **System**, inside the final accept transaction, when `accepted == requested` | Row lock; accepted⇒allocation invariant | `filledAt` set; audit |
| `OPEN` | `CANCELLED` | PMO/Admin (FR-003) | Reason non-blank | `cancelledAt/By/reason`; request becomes read-only; accepted allocations untouched (D3) |
| `IN_PROGRESS` | `CANCELLED` | PMO/Admin (FR-003) | Reason non-blank | `cancelledAt/By/reason`; request becomes read-only; accepted allocations untouched (D3) |
| `FILLED` | `OPEN` | **Not provided** | — | No reopening (D3) — e.g. if an accepted allocation is ended early |
| `FILLED` | `CANCELLED` | **Not provided** | — | PENDING (D3) |
| `CANCELLED` | any | **Not provided** | — | Terminal |

**Edit restrictions while `OPEN`** (confirmed D3): `numberOfResources ≥ acceptedCount`; `projectId` immutable once a candidate exists; date/skill changes allowed but produce a *stale snapshot* warning; start date earlier than an accepted candidate's allocation start is not blocked by Module 03 (the allocation is an independent Module 02 record). Shortlisting and candidate outcomes are allowed while `OPEN` or `IN_PROGRESS`; cancellation is allowed from either status.

**Derived fill state** (not stored): `NOT_STARTED` (0 accepted) · `PARTIAL` (0 < accepted < requested) · `COMPLETE` (accepted = requested ⇔ `FILLED`).

### 6.3 Candidate lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING : shortlist
    PENDING --> NEEDS_FOLLOW_UP : record follow-up
    NEEDS_FOLLOW_UP --> PENDING : follow-up resolved
    PENDING --> ACCEPTED : accept + allocation
    NEEDS_FOLLOW_UP --> ACCEPTED : accept + allocation
    PENDING --> REJECTED : reject with note
    NEEDS_FOLLOW_UP --> REJECTED : reject with note
    REJECTED --> PENDING : reconsider
    ACCEPTED --> [*]
```

| Outcome | Meaning | Entered via | Allowed next | Restrictions |
|---|---|---|---|---|
| `PENDING` | Shortlisted, no decision yet (initial) | Shortlist (FR-008); reconsider from `REJECTED` / follow-up resolved | `NEEDS_FOLLOW_UP`, `ACCEPTED`, `REJECTED` | Request must be `OPEN` or `IN_PROGRESS` |
| `NEEDS_FOLLOW_UP` | Waiting on information (PM answer, availability confirmation…) | Outcome endpoint (FR-009) | `PENDING`, `ACCEPTED`, `REJECTED` | Note recommended |
| `ACCEPTED` | Chosen; allocation created | **Accept endpoint only** (FR-010) | none (terminal in Module 03) | Requires `allocation_id`; cannot be changed or removed here; to undo, end the allocation in the allocation flow (D3: effect on request undecided) |
| `REJECTED` | Not chosen | Outcome endpoint | `PENDING` (reconsider) — **PENDING STAKEHOLDER DECISION** whether re-open is allowed | Note required (PROPOSED); request must be `OPEN` or `IN_PROGRESS` |

**Cross-cutting candidate rules:** one row per (request, employee); the first shortlist action moves the request to `IN_PROGRESS`; shortlisting, acceptance, and outcome changes are allowed while the request is `IN_PROGRESS`; `ACCEPTED` ⇔ `allocation_id IS NOT NULL` (DB check); every transition writes an audit entry and candidate outcome history; transitions are validated by a single transition table (enum method) so UI and backend cannot diverge.

### 6.4 Accept flow (sequence)

```mermaid
sequenceDiagram
    autonumber
    actor PMO as PMO/Admin
    participant UI as Accept dialog (frontend)
    participant API as StaffingRequestController
    participant SCS as StaffingCandidateService
    participant REQ as StaffingRequestRepository
    participant AS as AllocationService
    participant AUD as AuditService
    PMO->>UI: Confirm pre-filled allocation
    UI->>API: POST accept (allocation fields, override?)
    API->>SCS: accept(requestId, candidateId, dto)
    SCS->>REQ: findByIdForUpdate(requestId) - row lock
    SCS->>SCS: check OPEN, candidate not ACCEPTED, accepted below requested
    SCS->>AS: create(AllocationRequestDto)
    AS-->>SCS: AllocationResponseDto or exception
    SCS->>SCS: set ACCEPTED, allocation_id, maybe FILLED
    SCS->>AUD: log candidate and request changes
    SCS-->>API: result
    API-->>UI: 200 or 4xx - full rollback on any failure
```

---
## 7. Database Implementation Plan

> **PROPOSED.** No migration file is created by this planner. DDL below is **illustrative** and must be reviewed against `docs/db/liquibase-conventions.md` when implemented. `spring.jpa.hibernate.ddl-auto=validate` means the entities (section 8.2) and the migration must be written together and match exactly.

### 7.1 Numbering and file strategy

- Last registered file: `017-m2-audit-actions.sql` — **VERIFIED** in `db.changelog-master.xml`.
- **Next available number: `018`.** `014` is already used by `014-m2-engagement-skill.sql` and **must not be reused**; the old name `014-m2-staffing.sql` from `epic-05-staffing.md` is obsolete.
- Follow the Module 02 precedent (one file per epic, several ordered changesets, author = module tag): `013-m2-allocation.sql` (3 tables), `016-m2-governance-notify.sql` (3 tables).

| File (PROPOSED) | Changesets | Contents | Required? |
|---|---|---|---|
| `backend/src/main/resources/db/changelog/018-m3-staffing.sql` | `m3:1` | `staffing_request` + indexes | Yes |
| | `m3:2` | `staffing_request_skill` + indexes | Yes |
| | `m3:3` | `staffing_candidate` + indexes + partial unique index on `allocation_id` | Yes |
| | `m3:4` | `staffing_candidate_history` (append-only) + index | **Required** — confirmed decision 8 |
| | `m3:5` | Extend `audit_log_action_check` with new actions | **Not required** — reuse existing audit actions per decision 8 |
| `backend/src/main/resources/db/changelog/019-m3-staffing-demo-seed.sql` | `m3:1…` | Idempotent demo/test data (VALIDATED skills for demo employees, sample request) using `ON CONFLICT DO NOTHING` | **Not planned** — no Module 03 demo seed |

Master XML addition (PROPOSED), appended after the `017` include:

```xml
<include file="db/changelog/018-m3-staffing.sql" relativeToChangelogFile="false"/>
```

Rules inherited from conventions: header `--liquibase formatted sql`; every changeset has `--comment:` and `--rollback`; one logical change per changeset; no `CREATE OR REPLACE`; no native PG enums; plain `TIMESTAMP`; UUID PKs with `gen_random_uuid()`; never edit an already-applied changeset.

### 7.2 `staffing_request` (changeset `m3:1`)

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | `UUID` | NO | PK `pk_staffing_request`, default `gen_random_uuid()` |
| `project_id` | `UUID` | NO | FK `fk_staffing_request_project` → `project(id)` |
| `requested_role` | `VARCHAR(200)` | NO | free text (job-title list is open question OQ-01) |
| `number_of_resources` | `INT` | NO | `CHECK (number_of_resources >= 1)` |
| `allocation_pct` | `INT` | NO | `CHECK (allocation_pct BETWEEN 1 AND 100)`; required by confirmed D4 |
| `seniority_needed` | `VARCHAR(100)` | YES | free text, same family as `employee_workforce_profile.seniority_code` |
| `range_code` | `VARCHAR(100)` | YES | optional per confirmed D4 |
| `start_date` | `DATE` | NO | |
| `end_date` | `DATE` | YES | `CONSTRAINT chk_staffing_request_dates CHECK (end_date IS NULL OR start_date <= end_date)` |
| `status` | `VARCHAR(20)` | NO | default `'OPEN'`, `CHECK (status IN ('OPEN','IN_PROGRESS','FILLED','CANCELLED'))` — confirmed D2 |
| `notes` | `TEXT` | YES | |
| `filled_at` | `TIMESTAMP` | YES | `CHECK (status <> 'FILLED' OR filled_at IS NOT NULL)` |
| `cancel_reason` | `TEXT` | YES | `CHECK (status <> 'CANCELLED' OR (cancel_reason IS NOT NULL AND btrim(cancel_reason) <> ''))` |
| `cancelled_at` | `TIMESTAMP` | YES | |
| `cancelled_by` | `UUID` | YES | FK `fk_staffing_request_cancelled_by` → `"user"(id)` |
| `created_by`, `updated_by` | `UUID` | NO | FKs → `"user"(id)` (`fk_staffing_request_created_by`, `fk_staffing_request_updated_by`) |
| `created_at`, `updated_at` | `TIMESTAMP` | NO | default `now()` (maintained by `@CreationTimestamp`/`@UpdateTimestamp`) |

**Indexes:** `idx_staffing_request_project_id`, `idx_staffing_request_status`, `idx_staffing_request_dates (start_date, end_date)`, `idx_staffing_request_created_by`.
**Not stored on purpose:** `filled_count` (derived from candidates — see 7.4) and any priority/location/budget field (excluded by confirmed D4).

Illustrative DDL:

```sql
--liquibase formatted sql

--changeset m3:1
--comment: Create staffing_request table
CREATE TABLE staffing_request (
    id                   UUID          NOT NULL DEFAULT gen_random_uuid(),
    project_id           UUID          NOT NULL,
    requested_role       VARCHAR(200)  NOT NULL,
    number_of_resources  INT           NOT NULL CHECK (number_of_resources >= 1),
    allocation_pct       INT           NOT NULL CHECK (allocation_pct BETWEEN 1 AND 100),
    seniority_needed     VARCHAR(100),
    range_code           VARCHAR(100),
    start_date           DATE          NOT NULL,
    end_date             DATE,
    status               VARCHAR(20)   NOT NULL DEFAULT 'OPEN'
        CHECK (status IN ('OPEN','IN_PROGRESS','FILLED','CANCELLED')),
    notes                TEXT,
    filled_at            TIMESTAMP,
    cancel_reason        TEXT,
    cancelled_at         TIMESTAMP,
    cancelled_by         UUID,
    created_by           UUID          NOT NULL,
    updated_by           UUID          NOT NULL,
    created_at           TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at           TIMESTAMP     NOT NULL DEFAULT now(),
    CONSTRAINT pk_staffing_request PRIMARY KEY (id),
    CONSTRAINT fk_staffing_request_project FOREIGN KEY (project_id) REFERENCES project(id),
    CONSTRAINT fk_staffing_request_created_by FOREIGN KEY (created_by) REFERENCES "user"(id),
    CONSTRAINT fk_staffing_request_updated_by FOREIGN KEY (updated_by) REFERENCES "user"(id),
    CONSTRAINT fk_staffing_request_cancelled_by FOREIGN KEY (cancelled_by) REFERENCES "user"(id),
    CONSTRAINT chk_staffing_request_dates CHECK (end_date IS NULL OR start_date <= end_date),
    CONSTRAINT chk_staffing_request_filled CHECK (status <> 'FILLED' OR filled_at IS NOT NULL),
    CONSTRAINT chk_staffing_request_cancelled
        CHECK (status <> 'CANCELLED' OR (cancel_reason IS NOT NULL AND btrim(cancel_reason) <> ''))
);
CREATE INDEX idx_staffing_request_project_id ON staffing_request(project_id);
CREATE INDEX idx_staffing_request_status ON staffing_request(status);
CREATE INDEX idx_staffing_request_dates ON staffing_request(start_date, end_date);
CREATE INDEX idx_staffing_request_created_by ON staffing_request(created_by);
--rollback DROP TABLE staffing_request;
```

### 7.3 `staffing_request_skill` (changeset `m3:2`)

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | `UUID` | NO | PK `pk_staffing_request_skill` (the Module 02 data-model sketch listed no PK; a surrogate id keeps JPA simple) |
| `request_id` | `UUID` | NO | FK `fk_staffing_request_skill_request` → `staffing_request(id)` |
| `skill_id` | `UUID` | NO | FK `fk_staffing_request_skill_skill` → `skill(id)` (Module 01 catalog, read-only) |
| `required_level` | `INT` | NO | FK `fk_staffing_request_skill_level` → `knowledge_level(id)` (same pattern as `fk_es_*` in `003`) |
| `mandatory` | `BOOLEAN` | NO | default `TRUE` (`FALSE` = preferred) |
| `weight` | `INT` | NO | `CHECK (weight BETWEEN 1 AND 10)` (upper bound PROPOSED); default set by the service from `mandatory` (2/1 — D5) |

**Constraints/indexes:** `CONSTRAINT uq_staffing_request_skill_request_skill UNIQUE (request_id, skill_id)`; `idx_staffing_request_skill_request_id`, `idx_staffing_request_skill_skill_id`.
Replace-as-a-set on update is done by the service; because there are no deletes elsewhere in the schema, **PROPOSED** approach is `DELETE` + re-insert of these *configuration* rows inside the update transaction (candidate snapshots keep the historical skill names, so no FK from candidates to this table).

### 7.4 `staffing_candidate` (changeset `m3:3`)

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | `UUID` | NO | PK `pk_staffing_candidate` |
| `request_id` | `UUID` | NO | FK `fk_staffing_candidate_request` → `staffing_request(id)` |
| `employee_id` | `UUID` | NO | FK `fk_staffing_candidate_employee` → `employee(id)` |
| `outcome` | `VARCHAR(20)` | NO | default `'PENDING'`, `CHECK (outcome IN ('PENDING','NEEDS_FOLLOW_UP','ACCEPTED','REJECTED'))` |
| `match_percentage` | `NUMERIC(5,2)` | NO | snapshot at shortlist time |
| `recommended` | `BOOLEAN` | NO | snapshot (threshold may change later) |
| `availability_pct` | `INT` | NO | snapshot: min availability over the request range |
| `match_snapshot` | `JSONB` | NO | matched / missing / below-level skills as of shortlist time (JPA: `String` + `@JdbcTypeCode(SqlTypes.JSON)`, same as `WorkflowRequest.payload`) |
| `exception_note` | `TEXT` | YES | required when `recommended = false` |
| `outcome_note` | `TEXT` | YES | rejection/follow-up note |
| `outcome_changed_at` | `TIMESTAMP` | YES | |
| `outcome_changed_by` | `UUID` | YES | FK → `"user"(id)` |
| `allocation_id` | `UUID` | YES | FK `fk_staffing_candidate_allocation` → `allocation(id)`; set on acceptance |
| `added_by` | `UUID` | NO | FK → `"user"(id)` |
| `created_at`, `updated_at` | `TIMESTAMP` | NO | default `now()` |

**Constraints:**
- `uq_staffing_candidate_request_employee UNIQUE (request_id, employee_id)`
- `chk_staffing_candidate_exception_note CHECK (recommended OR (exception_note IS NOT NULL AND btrim(exception_note) <> ''))`; this includes candidates blocked from recommendation by a missing mandatory skill, even when their numeric score reaches 80%.
- `chk_staffing_candidate_accepted CHECK ((outcome = 'ACCEPTED') = (allocation_id IS NOT NULL))` — accepted ⇔ allocation linked
- `CREATE UNIQUE INDEX uq_staffing_candidate_allocation_id ON staffing_candidate(allocation_id) WHERE allocation_id IS NOT NULL` — one allocation ↔ at most one candidate

**Indexes:** `idx_staffing_candidate_request_id`, `idx_staffing_candidate_employee_id`, `idx_staffing_candidate_outcome`.

**Why accepted count is derived, not stored.** `acceptedCount = COUNT(*) WHERE request_id = ? AND outcome = 'ACCEPTED'`. With the `chk_…accepted` constraint plus the row lock in section 8.7 this cannot drift from reality, unlike a `filled_count` column. (Alternative — a stored counter with a `CHECK (filled_count <= number_of_resources)` — is acceptable if profiling shows the count query is hot; **PROPOSED** default is derived.)

### 7.5 Audit and history structures

| Structure | Status | Notes |
|---|---|---|
| `audit_log` (existing, immutable, written via `AuditService`) | **Reuse — required** | New `entity_name` values: `StaffingRequest`, `StaffingCandidate` (free text column; `entity_id` is `VARCHAR(36)`). Mapping onto the **existing** actions (no migration): create → `CREATE`; update/outcome change → `UPDATE`; reject → `REJECT`; cancel or auto-fill → `CLOSE` (declared in `AuditAction` and the DB CHECK but currently unused in code); accept → `APPROVE` (semantic stretch) **or** a new action. |
| Extra audit actions (`CANCEL`, `ACCEPT`) | **Not in MVP (D8)** | Reuse existing actions: `CLOSE` for cancellation/fill and `APPROVE` for acceptance; no `AuditAction` or audit constraint migration. |
| `staffing_candidate_history` (`m3:4`) | **Required (D8)** | Append-only: `id`, `candidate_id` FK, `previous_outcome`, `new_outcome`, `note`, `changed_by` FK, `changed_at`; index on `candidate_id`. Precedent: `allocation_history`. Never UPDATE/DELETE. Gives the detail page a dedicated, role-restricted timeline without exposing `audit_log` (see R-09). |
| Request-level history | Via `audit_log` only | Request changes are low volume; no dedicated table proposed. |

### 7.6 Proposed ER diagram

```mermaid
erDiagram
    project ||--o{ staffing_request : "has demand"
    staffing_request ||--|{ staffing_request_skill : "requires"
    skill ||--o{ staffing_request_skill : "requested as"
    knowledge_level ||--o{ staffing_request_skill : "required level"
    staffing_request ||--o{ staffing_candidate : "shortlists"
    employee ||--o{ staffing_candidate : "is candidate"
    allocation |o--o| staffing_candidate : "created from"
    staffing_candidate ||--o{ staffing_candidate_history : "outcome history (conditional)"
    user ||--o{ staffing_request : "created_by"
    user ||--o{ staffing_candidate : "added_by"

    staffing_request {
        uuid id PK
        uuid project_id FK
        string requested_role
        int number_of_resources
        int allocation_pct
        string seniority_needed
        string range_code
        date start_date
        date end_date
        string status "OPEN IN_PROGRESS FILLED CANCELLED"
        text notes
        timestamp filled_at
        text cancel_reason
        timestamp cancelled_at
        uuid cancelled_by FK
        uuid created_by FK
        uuid updated_by FK
        timestamp created_at
        timestamp updated_at
    }
    staffing_request_skill {
        uuid id PK
        uuid request_id FK
        uuid skill_id FK
        int required_level FK
        boolean mandatory
        int weight
    }
    staffing_candidate {
        uuid id PK
        uuid request_id FK
        uuid employee_id FK
        string outcome "PENDING NEEDS_FOLLOW_UP ACCEPTED REJECTED"
        decimal match_percentage
        boolean recommended
        int availability_pct
        jsonb match_snapshot
        text exception_note
        text outcome_note
        timestamp outcome_changed_at
        uuid outcome_changed_by FK
        uuid allocation_id FK "unique when not null"
        uuid added_by FK
        timestamp created_at
        timestamp updated_at
    }
    staffing_candidate_history {
        uuid id PK
        uuid candidate_id FK
        string previous_outcome
        string new_outcome
        text note
        uuid changed_by FK
        timestamp changed_at
    }
    project {
        uuid id PK
    }
    skill {
        uuid id PK
    }
    knowledge_level {
        int id PK
    }
    employee {
        uuid id PK
    }
    allocation {
        uuid id PK
    }
    user {
        uuid id PK
    }
```

*(`project`, `skill`, `knowledge_level`, `employee`, `allocation`, `user` are **existing** tables shown only by key; `user` is `"user"` in SQL. `staffing_candidate_history` is conditional on D8.)*

### 7.7 JPA / mapping notes (entities must match the DDL because `ddl-auto=validate`)

- `NUMERIC(5,2)` ↔ `BigDecimal` with `@Column(precision = 5, scale = 2)`.
- `JSONB` ↔ `String` + `@JdbcTypeCode(SqlTypes.JSON)` + `@Column(columnDefinition = "jsonb")` (precedent: `WorkflowRequest.payload`).
- Enums ↔ `@Enumerated(EnumType.STRING)` + `VARCHAR`.
- Timestamps ↔ `Instant` with `@CreationTimestamp` / `@UpdateTimestamp` (as in `Allocation`).
- UUID ids ↔ `@GeneratedValue(strategy = GenerationType.UUID)`.

### 7.8 Migration verification plan

1. Application start on an empty embedded PostgreSQL (Zonky) applies `001…018` cleanly — every existing `@SpringBootTest` already does this; add an explicit assertion test that the new tables/constraints exist (information_schema).
2. Constraint tests via `JdbcTemplate` inserts that must fail: bad status/outcome, `end_date < start_date`, `number_of_resources = 0`, duplicate (request, employee), below-threshold candidate without note, `ACCEPTED` without allocation, `allocation_id` on a non-accepted row, duplicate `allocation_id`.
3. Rollback verification (manual/CI step): apply, then `liquibase rollback-count` for the `m3` changesets on a scratch DB and confirm tables are gone and `017` state is intact. **NOT VERIFIED** how rollback is exercised in the current CI — see `scripts/` (no migration-rollback script found).
4. Re-run Module 01/02 automation suites after migration.

---

## 8. Backend Implementation Plan

### 8.1 Package layout (PROPOSED)

Follow the Module 02 convention — put Module 03 code under the existing `it.eng.wsm.skillmatrix.workforce` sub-packages, prefix classes with `Staffing`. This also keeps the new services in the same package as `AvailabilityService`, whose helper methods are package-private (see 8.5.3).

| Layer | New file (all PROPOSED) |
|---|---|
| enums | `workforce/enums/StaffingRequestStatus.java`, `StaffingCandidateOutcome.java` (with transition table), `StaffingFillState.java`, `SeniorityMatch.java` |
| entity | `workforce/entity/StaffingRequest.java`, `StaffingRequestSkill.java`, `StaffingCandidate.java`, *(conditional)* `StaffingCandidateHistory.java` |
| repository | `workforce/repository/StaffingRequestRepository.java`, `StaffingRequestSkillRepository.java`, `StaffingCandidateRepository.java`, `ValidatedSkillReadRepository.java`, *(conditional)* `StaffingCandidateHistoryRepository.java` |
| dto.request | `StaffingRequestRequestDto`, `StaffingRequestSkillRequestDto`, `StaffingCancelRequestDto`, `StaffingCandidateAddRequestDto`, `StaffingCandidateOutcomeRequestDto`, `StaffingCandidateAcceptRequestDto` |
| dto.response | `StaffingRequestResponseDto`, `StaffingRequestSkillResponseDto`, `StaffingRequestSummaryResponseDto` (dashboard), `CandidateMatchResponseDto` (+ nested `MatchedSkillDto`, `MissingSkillDto`), `StaffingCandidateResponseDto`, *(conditional)* `StaffingCandidateHistoryResponseDto` |
| mapper | `workforce/mapper/StaffingMapper.java` (MapStruct `componentModel = "spring"`, like `AllocationMapper`) |
| service | `StaffingRequestService`, `StaffingCandidateService`, `CandidateMatchingService`, `StaffingAvailabilityCalculator`, `StaffingSecuritySupport` |
| controller | `StaffingRequestController` (`/api/staffing-requests`), `StaffingCandidateController` (`/api/staffing-requests/{requestId}/…`) |
| config | `workforce/config/StaffingProperties.java` (`@ConfigurationProperties("app.staffing")`) — or `config/` package, matching where `OpenApiConfig` lives |

**Existing files expected to be edited (small, additive):** `exception/GlobalExceptionHandler.java` (locking/integrity → 409); `enums/AuditAction.java` + `017`-style migration **only if** D8 adds actions; `workforce/repository/EmployeeWorkforceProfileRepository.java` (add seniority lookup query) — or a new read repository instead; `workforce/service/AvailabilityService.java` (**only** if `computeCapacityPct` must become public — prefer keeping new code in the same package instead); `application.yml` (defaults for `app.staffing.*`, optional). No Module 01 file is edited.

### 8.2 Entities

| Entity | Notes |
|---|---|
| `StaffingRequest` | `@ManyToOne(LAZY) Project`; `@OneToMany(mappedBy="request", cascade=ALL, orphanRemoval=true) List<StaffingRequestSkill> skills`; status enum; audit user refs; no stored filled count |
| `StaffingRequestSkill` | `@ManyToOne(LAZY) StaffingRequest`, `@ManyToOne(LAZY) Skill` (M1 entity, read-only), `Integer requiredLevel`, `boolean mandatory`, `int weight` |
| `StaffingCandidate` | `@ManyToOne(LAZY)` request, employee, nullable `Allocation`; outcome; snapshot fields; `matchSnapshot` JSON `String` |
| `StaffingCandidateHistory` *(conditional)* | append-only, no setters after creation |

Module 01 entities (`Skill`, `Employee`, `EmployeeSkill`) are referenced but **never mutated** by Module 03 code.

### 8.3 Repositories

| Repository | Key methods (PROPOSED) |
|---|---|
| `StaffingRequestRepository` | `JpaRepository` + `JpaSpecificationExecutor` (filters); `@Lock(PESSIMISTIC_WRITE) @QueryHints(lock.timeout) findByIdForUpdate(UUID)`; dashboard count queries by status |
| `StaffingRequestSkillRepository` | `findByRequestId`; (or managed via cascade) |
| `StaffingCandidateRepository` | `findByRequestId…`, `existsByRequestIdAndEmployeeId`, `countByRequestIdAndOutcome`, `countGroupedByRequest(Collection<UUID>)` (list page fill counts without N+1), `findByAllocationId` |
| `ValidatedSkillReadRepository` | Read-only projection query over the **existing** `EmployeeSkill` entity: employee id, skill id, `managerValidatedLevel` where `validationStatus = VALIDATED`, `managerValidatedLevel IS NOT NULL`, `skill.status = ACTIVE`, `skill.id IN :skillIds`. Lives in the `workforce` package so **no Module 01 file changes** (the existing `EmployeeSkillRepository` has no bulk-by-skill query) |
| `AllocationRepository` (existing) | Reuse `findInDateRange(start, end)` (JOIN FETCH employee+project — heavier than needed; a lean projection query in a new read repository is a PROPOSED optimisation) |
| `EmployeeWorkforceProfileRepository` (existing, empty) | Add e.g. `findLatestSeniorityCodes(employeeIds, asOfDate)` (PROPOSED additive change) |

### 8.4 DTOs and validation

| DTO | Bean Validation (PROPOSED) | Service-level validation |
|---|---|---|
| `StaffingRequestRequestDto` | `@NotNull projectId`; `@NotBlank @Size(max=200) requestedRole`; `@NotNull @Min(1) numberOfResources`; `@NotNull @Min(1) @Max(100) allocationPct`; `@Size(max=100) seniorityNeeded`, `rangeCode`; `@NotNull startDate`; `@NotEmpty @Valid List<StaffingRequestSkillRequestDto> skills` | project exists and is `ACTIVE`/`PIPELINE`; `endDate ≥ startDate`; skills exist & `ACTIVE`; no duplicate skills; `numberOfResources ≥ acceptedCount` on update |
| `StaffingRequestSkillRequestDto` | `@NotNull skillId`; `@NotNull @Min(1) @Max(5) requiredLevel`; `boolean mandatory`; `@Min(1) @Max(10) weight` (optional → default) | catalog lookup |
| `StaffingCancelRequestDto` | `@NotBlank @Size(max=2000) reason` | status `OPEN` or `IN_PROGRESS` |
| `StaffingCandidateAddRequestDto` | `@NotNull employeeId`; `@Size(max=2000) exceptionNote` | recompute match server-side; note required iff not recommended |
| `StaffingCandidateOutcomeRequestDto` | `@NotNull outcome`; `@Size(max=2000) note` | `ACCEPTED` rejected here; transition table; note required for `REJECTED` |
| `StaffingCandidateAcceptRequestDto` | mirrors `AllocationRequestDto` constraints (`@Min(1) @Max(100) allocationPct`, `@NotNull startDate`, optional `endDate`, `roleName`, `comment`, `override`, `reason`) | allocation rules delegated to `AllocationService` (**not re-implemented**) |
| Response DTOs | Lombok `@Data @Builder` like `AllocationResponseDto` (workforce convention) | `CandidateMatchResponseDto` never exposes self-assessed level, comments, unvalidated skills, or certifications |

Custom `fieldErrors` are produced by the existing `MethodArgumentNotValidException` handler.

### 8.5 Services

#### 8.5.1 `StaffingRequestService` (class-level `@Transactional`)
`create`, `update`, `cancel`, `findAll(Specification, Pageable)`, `findById`, `summary`. Resolves current user via `WorkforceSecuritySupport.resolveCurrentUser()`; asserts staffing access via `StaffingSecuritySupport`; validates project through `ProjectRepository`/`ProjectService.findProjectOrThrow` (package-private — same package); audits via `AuditService.logWorkforceAction`. `update`/`cancel` take the request row lock (`findByIdForUpdate`) so they serialise with `accept`.

#### 8.5.2 Matching engine — `CandidateMatchingService` (`@Transactional(readOnly = true)`)

```mermaid
flowchart TD
    A[Load request + requested skills] --> B[Load eligible employees: ACTIVE, scope = org-wide]
    B --> C[Bulk load VALIDATED skills for requested skill ids]
    C --> D[Bulk load allocations overlapping request range]
    D --> E[Bulk load latest seniority codes]
    E --> F[For each employee: score skills]
    F --> G[Compute availability over range]
    G --> H[Flag recommended, missing mandatory, seniority match, already shortlisted]
    H --> I[Sort: match desc, availability desc, name asc]
    I --> J[Apply filters minMatchPct onlyFits then page]
```

Algorithm (PROVISIONAL rules, isolated so they can change):

1. `Map<skillId, RequestedSkill>` from the request; `totalPoints = Σ points(skill)` where `points = weight` (defaults 2/1).
2. For each eligible employee `e`: for each requested skill `s`, look up `validatedLevel(e, s)` from the bulk map. `matched` if present and `validatedLevel ≥ s.requiredLevel`; `belowLevel` if present but lower; `missing` if absent. `matchedPoints = Σ points(matched)`.
3. `matchPct = round(matchedPoints / totalPoints × 100, 2)`; `recommended = matchPct ≥ threshold` (optionally `&& !missingMandatory` per config); `missingMandatory = exists mandatory skill not matched`.
4. Availability via `StaffingAvailabilityCalculator` (8.5.3). Seniority: compare the employee's latest `seniority_code` (effective on or before request start) with `seniorityNeeded` → `EXACT`/`DIFFERENT`/`UNKNOWN` (case-insensitive trim compare; informational).
5. Sort, filter, page **in memory** (all data already bulk-loaded; result set bounded by number of active employees). Performance with real headcount is **NOT VERIFIED** — add a guard test and measure in Phase 5.

The scoring function must be a **pure static/instance method with no I/O** so it can be unit-tested table-style and swapped when decisions change.

#### 8.5.3 `StaffingAvailabilityCalculator`

- Placed in `workforce.service` (same package as `AvailabilityService`) to reuse its package-private helpers `computeCapacityPct(Employee)` and `loadScopedEmployees(User, orgUnit)`; **do not** call `computeForAllEmployees` — it is single-date and applies catalog-read assertions/scope predicates meant for the availability page.
- Algorithm (sweep, not per-day loops): clip each overlapping allocation to `[start, end]` (end = `start + horizon` if open-ended), build ±`allocation_pct` events at `start` and `end+1`, sort, keep a running total; `maxAllocated = max(running total)`; `availabilityPct = capacityPct − maxAllocated`; `availabilityAtStartPct = capacityPct − total active on start date`. Active semantics must equal `AllocationLifecycleSupport.isActiveOnDate` (`start ≤ d ≤ end` or open-ended).
- Verification: property-style unit test comparing sweep output to a brute-force day loop, and a consistency test against `ConflictDetectionService.check` (FR-007 acceptance #4).
- Leave is not modelled (limitation L2). Negative values (overallocated by override) are returned raw; UI floors the display at 0.

#### 8.5.4 `StaffingCandidateService` (class-level `@Transactional`)
`addCandidate`, `updateOutcome`, `accept`, `findByRequest`. Each mutation: assert staffing access → lock request row → validate state/transition → mutate → audit (and history if D8) in the same transaction. `addCandidate` calls the matching service for a **single** employee (same scoring code path) and snapshots the result.

#### 8.5.5 `StaffingSecuritySupport` (PROPOSED)
Wraps `WorkforceSecuritySupport.resolveCurrentUser()` and exposes `assertCanManageStaffing(User)` (ADMIN, PMO). Keeping it separate avoids editing `WorkforceSecuritySupport` and makes the role set a single change point when D7 is decided.

### 8.6 Allocation integration

- **Single entry point:** `AllocationService.create(AllocationRequestDto)` (`workforce/service/AllocationService.java`). It already performs: employee ACTIVE check, project ACTIVE/PIPELINE check, date and pct validation, `ConflictDetectionService.check`, ADMIN/PMO override with mandatory reason, `allocation_history` row, `audit_log` row (`CREATE` or `OVERRIDE`), optional comment.
- **Mapping on accept:** `employeeId` ← candidate; `projectId` ← request; `roleName` ← body or `requestedRole` (truncate to 200); `allocationPct` ← body (default `request.allocationPct`); `startDate`/`endDate` ← body (default request dates); `override`/`reason` ← body; `comment` ← body plus an automatic reference (e.g. `Staffing request <id>`) so the allocation is traceable even without a DB link on `allocation`.
- **Link:** after a successful `create`, set `candidate.allocation = allocationRepository.getReferenceById(response.getId())` (or look up by id) — **no schema change to `allocation`**. (Alternative from `epic-05-staffing.md`: add `source_request_id` to `allocation`; **not recommended** because it modifies a Module 02 table and its regression surface — raise in D7 if stakeholders want it.)
- **Current-user coupling (L6):** `AllocationService` reads the user from the `SecurityContext`; `accept` must therefore run synchronously in the request thread. Precedent: `WorkflowService` already calls `allocationService` the same way.
- **Do not catch** `AllocationConflictException` / `AccessDeniedException` / `IllegalArgumentException` thrown by `AllocationService.create` inside the accept transaction and continue. `AllocationService` is class-level `@Transactional`, so a caught runtime exception would leave the shared transaction rollback-only (`UnexpectedRollbackException`). Let it propagate; `GlobalExceptionHandler` already returns `400` + `fieldErrors` for conflicts, and the whole transaction rolls back (candidate stays as it was).
- **Out-of-band changes:** if an accepted candidate's allocation is later edited/ended in the allocation flow, the candidate stays `ACCEPTED` and shows the current allocation lifecycle read-only. Automatically reopening the request is **PENDING (D3)**.

### 8.7 Transaction management and concurrency

| Concern | Plan |
|---|---|
| Atomicity of accept | One `@Transactional` method: lock → validate → `AllocationService.create` → set candidate/request → audit. Any exception rolls back everything |
| Overfill prevention | `StaffingRequestRepository.findByIdForUpdate` (`PESSIMISTIC_WRITE`, lock timeout hint e.g. 5 s) at the start of `accept`, `update`, `cancel`, `addCandidate`, `updateOutcome`. Inside the lock: `acceptedCount < numberOfResources`; update requires `OPEN`, while candidate actions require `IN_PROGRESS` (or `OPEN` for the first shortlist) |
| DB safety net | `chk_staffing_candidate_accepted`, partial unique index on `allocation_id`, unique `(request_id, employee_id)` |
| Read paths | `@Transactional(readOnly = true)`; matching does no writes |
| Same-employee concurrent allocation | Not serialised by Module 02 (no locking in `AllocationService`); two different requests accepting the same employee simultaneously could both pass conflict detection. **Risk R-05**; mitigation: lock the employee row (`SELECT … FOR UPDATE` on `employee`) inside `accept` before `AllocationService.create` (PROPOSED) |
| Audit | Synchronous `AuditService` call inside the same transaction (project rule: no `@Async`) |

### 8.8 Exception handling

Reuse existing exceptions and mappings: `ResourceNotFoundException` (404), `IllegalArgumentException` (400), `IllegalStateException` (409 — use for invalid state/transition/overfill), `DuplicateResourceException` (409 — duplicate candidate), `AccessDeniedException` (403), `AllocationConflictException` (400 + `fieldErrors`). **PROPOSED additions** to `GlobalExceptionHandler`: `PessimisticLockingFailureException`/`CannotAcquireLockException` → `409` ("request is being modified, retry"); `DataIntegrityViolationException` → `409` (logged, generic message) so DB constraint hits never surface as `500`. Error body shape stays the existing `ApiErrorResponse`.

### 8.9 Proposed REST endpoints

> **All endpoints below are PROPOSED. None exist today.** Names align with `optimal-spec.md` §9 (`/api/staffing-requests`) and `docs/tasks/module-02/epic-05-staffing.md`, with one deliberate deviation: the earlier design used `GET …/{id}/candidates` to *trigger matching*; this planner separates **`/matches`** (computed, read-only, not persisted) from **`/candidates`** (persisted shortlist) to avoid ambiguity. Staffing roles are confirmed as ADMIN/PMO (D7/D8).

Base: `/api` (under context path `/wms/skillmatrix`). Roles column: A = ADMIN, P = PMO.

| # | Method & path | Responsibility | Roles | Success | Notable errors |
|---|---|---|---|---|---|
| 1 | `GET /api/staffing-requests` | Paginated list; filters `status`, `projectId`, `fillState`, `search`, `startFrom`, `startTo` | A, P | 200 `Page` | 403; 400 invalid sort |
| 2 | `POST /api/staffing-requests` | Create request with skills (FR-001/004) | A, P | 201 | 400, 403, 404 project |
| 3 | `GET /api/staffing-requests/{id}` | Detail incl. skills, `acceptedCount`, `remainingCount`, `fillState` | A, P | 200 | 403, 404 |
| 4 | `PUT /api/staffing-requests/{id}` | Update `OPEN` request (FR-002) | A, P | 200 | 400, 403, 404, 409 |
| 5 | `POST /api/staffing-requests/{id}/cancel` | Cancel with reason (FR-003) | A, P | 200 | 400, 403, 404, 409 |
| 6 | `GET /api/staffing-requests/summary` | Dashboard counts (FR-015) | A, P | 200 | 403 |
| 7 | `GET /api/staffing-requests/{id}/matches` | On-demand ranked candidate list (FR-005/006/007); filters `minMatchPct`, `onlyFitsAllocation`, `search`; paging | A, P | 200 `Page` | 403, 404 (read is allowed for any request status; the UI disables shortlist actions for `FILLED`/`CANCELLED`) |
| 8 | `GET /api/staffing-requests/{id}/candidates` | Persisted shortlist with snapshots, outcomes, allocation link | A, P | 200 | 403, 404 |
| 9 | `POST /api/staffing-requests/{id}/candidates` | Shortlist an employee (+ exception note) (FR-008) | A, P | 201 | 400, 403, 404, 409 |
| 10 | `PUT /api/staffing-requests/{id}/candidates/{candidateId}/outcome` | Set `PENDING`/`NEEDS_FOLLOW_UP`/`REJECTED` (FR-009) | A, P | 200 | 400, 403, 404, 409 |
| 11 | `POST /api/staffing-requests/{id}/candidates/{candidateId}/accept` | Accept + create allocation atomically (FR-010/011/013) | A, P | 201 (candidate + allocation + request state) | 400 (conflict `fieldErrors`), 403, 404, 409 |
| 12 | `GET /api/staffing-requests/{id}/history` | Change timeline — **conditional (D8)** | A, P | 200 | 403, 404 |

**Not proposed (MVP-first rule):** `DELETE` of requests or candidates (use `CANCELLED` / `REJECTED`); request approve/reject endpoints (no approval state unless D2 says so); notification endpoints.

### 8.10 Authorization implementation

1. Controller: `@PreAuthorize("hasAnyRole('ADMIN','PMO')")` on both staffing controllers (defence in depth; `@EnableMethodSecurity` is already enabled in `SecurityConfig`).
2. Service: `StaffingSecuritySupport.assertCanManageStaffing(currentUser)` as the first statement of every public method (matches the existing workforce services, which do **not** rely on `@PreAuthorize`).
3. Accept additionally inherits `AllocationService.assertCanWrite` and the ADMIN/PMO-only override rule.
4. Full per-role matrix in [section 10](#10-security-and-rbac).

### 8.11 Configuration (PROPOSED)

```yaml
app:
  staffing:
    recommended-threshold-pct: 80
    mandatory-points: 2
    preferred-points: 1
    missing-mandatory-blocks-recommended: false
    open-ended-horizon-days: 365
    exception-note-min-length: 10
```
Bound through `@ConfigurationProperties` so decision outcomes (D5/D6/D7) are config/one-method changes, not refactors.

---
## 9. Frontend Implementation Plan

> **PROPOSED.** Follow the existing architecture (section 2.1): lazy-loaded pages in `AppRouter.tsx`, React Query hooks in `features/<domain>`, MUI v5 components, `WorkforcePageHeader` for titles/breadcrumbs, `DataTable` for lists. Do **not** introduce new libraries (no form library — existing forms use controlled MUI `TextField` + local state + inline validation, e.g. `AllocationCreateDialog.tsx`).

### 9.1 Routes

All under the existing `/workforce/*` namespace (the brief places staffing under `/workforce/staffing`). Static segments (`new`, `dashboard`) are declared so they are not captured by `:id` (React Router v6 ranks static segments higher).

| Route (PROPOSED) | Page component | Roles (confirmed, D7) | Purpose |
|---|---|---|---|
| `/workforce/staffing/dashboard` | `StaffingDashboardPage` | ADMIN, PMO | KPI cards (FR-015) |
| `/workforce/staffing` | `StaffingRequestListPage` | ADMIN, PMO | Paginated, filterable request list (FR-014) |
| `/workforce/staffing/new` | `StaffingRequestFormPage` (create mode) | ADMIN, PMO | FR-001/004 |
| `/workforce/staffing/:id` | `StaffingRequestDetailPage` | ADMIN, PMO | Overview, skills, fill progress, **Shortlist & outcomes** tab, cancel (FR-003/009/012/013) |
| `/workforce/staffing/:id/edit` | `StaffingRequestFormPage` (edit mode) | ADMIN, PMO | FR-002 |
| `/workforce/staffing/:id/matches` | `StaffingCandidatesPage` | ADMIN, PMO | Candidate matching + shortlist actions (FR-005/006/007/008) |

Guard each group with `<ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.PMO]} />` (same pattern as `/workforce/import`). Unauthorised roles are redirected to `/dashboard` by the existing guard; **this is UX only — the backend enforces (FR-017).**

Sidebar (`frontend/src/layout/Sidebar.tsx`): add a **Staffing** item → `/workforce/staffing` (`visibleFor` ADMIN/PMO) and optionally **Staffing Dashboard**. Workforce dashboard page (`frontend/src/pages/Workforce/Dashboard/index.tsx`): add a link/card to the staffing dashboard (small additive edit).

### 9.2 New and changed files

| Area | Path (PROPOSED unless marked existing) | Notes |
|---|---|---|
| Types | `frontend/src/types/staffing.types.ts` | Mirrors the backend DTOs (`StaffingRequest`, `StaffingRequestSkill`, `CandidateMatch`, `StaffingCandidate`, request/accept payloads, summary) |
| Enums | `frontend/src/types/enums.ts` *(existing — additive)* | `StaffingRequestStatus`, `StaffingCandidateOutcome` |
| API hooks | `frontend/src/features/staffing/staffingApi.ts` | One hook per endpoint in 8.9, query keys `['staffing-requests', filters]`, `['staffing-request', id]`, `['staffing-matches', id, filters]`, `['staffing-candidates', id]`, `['staffing-summary']`; mutations invalidate request, candidates, summary **and** `['project-allocations', projectId]`, `['employee-allocations', employeeId]` after accept |
| Feature components | `frontend/src/features/staffing/` — `RequestSkillsEditor.tsx`, `CandidateMatchCard.tsx`, `SkillMatchChips.tsx`, `MatchBadge.tsx`, `FillProgress.tsx`, `ExceptionNoteDialog.tsx`, `CandidateOutcomeDialog.tsx`, `AcceptCandidateDialog.tsx`, `CancelRequestDialog.tsx` | Keep presentational pieces dumb; pages own data fetching |
| Pages | `frontend/src/pages/Workforce/Staffing/index.tsx` (list), `StaffingDashboard/index.tsx`, `StaffingRequestForm/index.tsx`, `StaffingRequestDetail/index.tsx`, `StaffingCandidates/index.tsx` | Same folder style as `pages/Workforce/ProjectDetail/index.tsx` |
| Router | `frontend/src/router/AppRouter.tsx` *(existing — edit)* | Lazy imports + guarded routes |
| Sidebar | `frontend/src/layout/Sidebar.tsx` *(existing — edit)* | nav entry |
| StatusChip | `frontend/src/components/StatusChip/StatusChip.tsx` *(existing — edit)* | Colour map lacks `OPEN`, `FILLED`, `PENDING`, `NEEDS_FOLLOW_UP`, `ACCEPTED`. (`REJECTED`/`NEEDS_CLARIFICATION`/`CANCELLED` already map to error/warning/default through other enums; keep semantics consistent.) |
| MSW mocks | `frontend/src/mocks/staffingHandlers.ts` (new) + register in `frontend/src/mocks/handlers.ts` *(existing — it spreads `...workforceHandlers`, add `...staffingHandlers`)* | Needed for route smoke and page tests |
| Tests | `frontend/src/automation/automation.test.tsx` *(existing — add `ROUTE_CASES`)*, new page/component tests next to their sources | See section 12 |

**Pagination shape.** `workforceApi.ts` uses the *flat* `PagedResponse` from `@features/employee/employeeApi` (`content,totalElements,totalPages,size,number`), while `frontend/src/types/pagination.types.ts` documents a *nested* `page` shape. Which one the real backend emits for `Page<T>` is **NOT VERIFIED at runtime** (no `VIA_DTO` setting found in `application.yml`); verify against a real `/api/projects` response in Phase 8 before typing the staffing list.

### 9.3 Page specifications

#### Staffing dashboard (`/workforce/staffing/dashboard`) — FR-015
- Cards (same `SummaryCard` pattern as the workforce dashboard): **Open**, **Partially filled**, **Filled**, **Cancelled**, **Open headcount gap**, **Starting within 30 days & unstaffed**; each links to the list with the matching filter.
- Loading: centred `CircularProgress` (as in `Workforce/Dashboard`). Error: inline `Alert` with retry. Responsive: `Grid` `xs=12 md=4`.

#### Request list (`/workforce/staffing`) — FR-014
- `WorkforcePageHeader` (breadcrumb *Workforce › Staffing*, action "New request").
- Filters: status, project (autocomplete via `useProjects`), fill state, text search, start-date window. Persist filters in URL search params (pattern used by `pages/AuditLog/index.tsx`).
- `DataTable` columns: Project, Role, Seniority, Resources (`FillProgress` e.g. 1/3), Dates, Status chip. Row click → detail. Server pagination via `DataTablePagination`.
- Empty state: "No staffing requests yet." Loading: built-in skeleton rows. Error: `DataTable error` prop.
- Responsive: table in `TableContainer` (horizontal scroll, MUI default); filters wrap (`Stack direction={{ xs:'column', md:'row' }}`).

#### Create/edit form (`/workforce/staffing/new`, `/:id/edit`) — FR-001/002/004
- Fields: project (autocomplete, required, hides `CLOSED`), role, number of resources, allocation %, seniority, (range code — D4), start/end date, notes; **skills editor** (add via `SkillPickerDialog`-style picker over `useSkills`, per-row level select via `LevelSelect`, mandatory/preferred toggle, weight read-only).
- Client-side validation mirrors section 8.4 (required fields, `endDate ≥ startDate`, resources ≥ 1, pct 1–100, ≥1 skill, no duplicates); server `fieldErrors` are mapped back onto fields; conflict/state errors (`409`) shown in an `Alert` (not toasted by `axiosClient`).
- Edit mode: disabled fields per restrictions (project when candidates exist; resources ≥ accepted); redirects to detail with a toast on success; whole page read-only for `FILLED`/`CANCELLED`.
- Submit button shows "Saving…" and is disabled while pending (existing pattern).

#### Request detail (`/workforce/staffing/:id`) — FR-003/009/012/013
- Header: role @ project, status chip, `FillProgress`, actions *Find candidates* (→ `/matches`), *Edit*, *Cancel* (reason dialog). *Edit* is available only in `OPEN`; *Find candidates* and *Cancel* are available in `OPEN`/`IN_PROGRESS`.
- Tabs: **Overview** (fields, skills with level/mandatory), **Shortlist & outcomes** (table: employee, snapshot match %, recommended/exception badge, availability, outcome chip, allocation link, actions *Update outcome* / *Accept*), **History** (only if D8 builds endpoint 12).
- *Stale snapshot* banner when request skills/dates changed after a candidate was shortlisted.
- Loading/not-found patterns copied from `ProjectDetail` (spinner; "not found" + back button).

#### Candidate matching (`/workforce/staffing/:id/matches`) — FR-005/006/007/008
- Request summary strip (role, dates, required skills as chips, remaining slots).
- Controls: min match %, "only fits requested allocation", name search; sort is **server-defined** (match desc → availability desc).
- Presentation: card per candidate (Epic 05 design) on desktop (`Grid` 2–3 columns), single column on `xs`; each card: name/org unit, **match %** + **Recommended** badge (≥80, advisory), matched skills (green), missing (red), below-level (amber), availability % (with at-start tooltip, warning chip when it doesn't fit), seniority indicator.
- Actions: **Add to shortlist** (opens `ExceptionNoteDialog` first when not recommended; note required), disabled "Shortlisted" state when already added; no Accept here — acceptance happens from the shortlist so the outcome history stays coherent (alternative flagged in D7).
- States: skeleton cards while loading; empty state "No eligible candidates match these filters"; `FILLED`/`CANCELLED` request → read-only banner.

#### Shortlist and outcome management — FR-008/009/010
- `CandidateOutcomeDialog`: outcome select limited to legal next states (derived from the same transition table as the backend), note field (required for `REJECTED`).
- `AcceptCandidateDialog`: pre-filled from the request (employee read-only, project read-only, role, % default = request %, start date default = request start, end date = request end); on `400` with allocation `fieldErrors` reuse `parseAllocationConflict` from `allocationApi.ts`; ADMIN/PMO see the **Override & Accept** path with mandatory reason (mirrors `AllocationCreateDialog`). **Option A (recommended):** new dialog duplicating only the form fields and reusing the conflict parser; **Option B:** parametrise `AllocationCreateDialog` — rejected for now because it would modify Module 02 UI and its tests.
- After success: invalidate caches (see 9.2), navigate back to detail, toast "Candidate accepted — allocation created", show link to the project allocation list.

### 9.4 Cross-cutting UI requirements

| Concern | Plan |
|---|---|
| **API integration** | Only through `staffingApi.ts` hooks over `@api/axiosClient`; no ad-hoc `axios` calls; types from `staffing.types.ts` |
| **Validation** | Mirror backend rules inline; backend is the source of truth; map `fieldErrors[]` (`{field, message}`) to inputs |
| **Loading states** | Spinner for full pages, `DataTable` skeleton for lists, skeleton cards for matches, disabled + "Saving…" on mutations |
| **Error handling** | `axiosClient` already toasts 400/403/500; **handle 404 and 409 locally** with `Alert`/not-found views; show allocation conflict details (date, total %, capacity %); never swallow errors silently |
| **Responsive** | `Grid`/`Stack` breakpoints (`xs`/`md`); dialogs `fullScreen` on `xs` via `useMediaQuery(theme.breakpoints.down('sm'))`; tables scroll horizontally |
| **RBAC** | Route guard + sidebar visibility + conditional action rendering from `useAuthStore((s) => s.user?.role)`; remember the backend is the real boundary |
| **Accessibility** | Labelled inputs, `aria-label` on icon buttons, visible focus, chips with text (not colour-only) — E2E selectors in this repo rely on roles/names, so keep names stable |
| **Design system** | MUI theme from `frontend/src/theme/theme.ts`; reuse `WorkforcePageHeader`, `DataTable`, `StatusChip`, Card/Stack patterns from existing workforce pages |

---

## 10. Security and RBAC

> Staffing access is confirmed as ADMIN/PMO only by decisions D7/D8. The brief baseline is *PMO/Admin* (`docs/tasks/module-03/README.md` §3), and `optimal-spec.md` §4.3 grants "Create staffing request" to Admin and PMO only.

### 10.1 Authorised roles and endpoint permissions (PROVISIONAL)

Legend: ✅ allowed · ❌ `403`

| Endpoint (PROPOSED) | ADMIN | PMO | LINE_MANAGER | HR | HR_BUSINESS_PARTNER | EMPLOYEE |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `GET /api/staffing-requests`, `GET …/{id}`, `GET …/summary` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `POST`, `PUT`, `cancel` on requests | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `GET …/{id}/matches` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `GET …/{id}/candidates` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `POST …/candidates` (shortlist) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `PUT …/candidates/{id}/outcome` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `POST …/candidates/{id}/accept` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Conflict **override** during accept | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `GET …/{id}/history` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |

### 10.2 Data validation
Bean Validation on every request DTO (section 8.4) + service-level business validation; reject unknown JSON properties is **NOT VERIFIED** as a global Jackson setting — do not rely on it; never trust client-supplied scores, status, filled counts, or allocation links; all identifiers re-loaded from the database; free-text fields length-capped; sort fields whitelisted (the existing `PropertyReferenceException` handler converts bad sort fields to `400`).

### 10.3 Candidate information protection
- Matching and shortlist responses contain employee names, org unit, **validated** skill names/levels and availability. This is Module 01 data that PMO **cannot read through the Module 01 API today** (`EmployeeSkillController` allows ADMIN/HR/LM only); D8 approves this disclosure for ADMIN/PMO through staffing only.
- Never return: self-assessed levels, employee/manager comments, unvalidated or archived skills, certifications, compensation or contract details.
- `exception_note` and `outcome_note` are visible only to staffing-authorised roles; they are **not** to be copied into `audit_log` payloads until R-09 is resolved (audit rows are currently readable by PMO/HRBP via `GET /api/audit-logs`, and EMPLOYEE/LM only see rows scoped to themselves/team). Use a purpose-built audit snapshot (ids + status + counts) rather than serialising whole DTOs.
- Logs must not include note text or skill levels.

### 10.4 Exception-note authorization
Only users allowed to shortlist (ADMIN/PMO) may add an exception note; the note is mandatory for below-threshold candidates (server decides "below threshold" using its own recomputation); notes are immutable after creation except through an audited outcome update (PROPOSED).

### 10.5 Allocation authorization
Acceptance **inherits** `AllocationService` rules: ADMIN/PMO unrestricted; LM direct reports only; HRBP own org units only; override ADMIN/PMO + mandatory reason. Because staffing accept is itself restricted to ADMIN/PMO, LM/HRBP paths are unreachable by design; the inherited rules remain a second line of defence.

### 10.6 Backend enforcement requirements (checklist)
1. `@PreAuthorize("hasAnyRole('ADMIN','PMO')")` on both staffing controllers **and** a service-level assertion (`StaffingSecuritySupport`).
2. Every state-changing method re-validates request status and candidate state server-side.
3. No endpoint infers permissions from UI-provided flags.
4. An RBAC integration test runs **each endpoint × each role** with real JWTs (including a valid low-privilege token — spec AC3) and asserts `403`.
5. Row-level rule: candidate ↔ request ownership checked (`candidate.request.id == path requestId`) on every candidate endpoint to prevent cross-request IDOR.
6. `docs/architecture/rbac-matrix.md` and `docs/tasks/module-03/` updated in the same change (Phase 10).

---

## 11. Implementation Phases

### Phase dependency overview

```mermaid
flowchart LR
    P1[P1 Inspection + decisions] --> P2[P2 DB migrations]
    P2 --> P3[P3 Domain + repos]
    P3 --> P4[P4 Request APIs]
    P4 --> P5[P5 Matching engine]
    P5 --> P6[P6 Shortlist + outcomes]
    P6 --> P7[P7 Allocation integration]
    P4 --> P8[P8 FE dashboard + requests]
    P5 --> P9[P9 FE matching]
    P6 --> P9
    P7 --> P9
    P8 --> P9
    P7 --> P10[P10 Test + docs + deploy]
    P9 --> P10
```

Phase 8 may start once the Phase 4 API contract is stable (develop against MSW mocks). Phase 9 needs the Phase 5–7 contracts. Schema-affecting decisions (D2, D4, D8) must be settled **before Phase 2** to avoid editing an applied changeset (never edit applied changesets; add a new one).

---

### Phase 1 — Repository inspection and requirements confirmation
- **Objectives:** Establish a trustworthy baseline and turn the eight open questions into confirmed requirements.
- **Tasks:**
  1. Inspection of repository and drafting of this planner — done (see section 16 for verification status).
  2. Run the existing suites and record results: `cd backend && mvn test`; `cd frontend && npm ci && npm run lint && npm test && npm run build`; `./scripts/run-automation-tests.sh`; optionally `./scripts/run-e2e-tests.sh` (needs the running stack).
  3. Walk `docs/tasks/module-02/epic-09-deploy.md` acceptance list (AC1–AC23, M1 regression) against the baseline; log gaps (including the missing `/workforce/allocations` route — decide "intentional via project detail" vs "needed").
  4. Hold the stakeholder session for D1–D8; record answers in section 15 and `docs/tasks/module-03/README.md`.
  5. Decide: demo-data seeding (`019`), seniority comparison rule, staffing notifications, whether HR/HRBP/LM get read access.
  6. Correct the stale parts of `.github/copilot-instructions.md` (next migration number, roles, error body, Module 03 source order) so Copilot agents do not generate `007-…` migrations.
- **Files/directories expected to change:** `docs/tasks/module-03/PLANNER.md`, `docs/tasks/module-03/README.md`, `.github/copilot-instructions.md`. No application source.
- **Dependencies:** access to stakeholders; a machine with Java 21, Node 18+, Maven 3.9+ (see `docs/automation/README.md`).
- **Deliverables:** baseline test report (pass/fail per suite); confirmed-decisions table; updated planner (statuses flipped from PENDING/PROVISIONAL where decided).
- **Acceptance criteria:** every one of D1–D8 has status *Decided* or an explicit, signed-off provisional default; baseline results recorded; Module 02 gap list recorded.
- **Tests required:** execution of existing suites only (no new tests).

### Phase 2 — Database design and Liquibase migrations
- **Objectives:** Create the Module 03 schema safely and reversibly.
- **Tasks:** write `018-m3-staffing.sql` (changesets `m3:1`–`m3:3`, plus `m3:4`/`m3:5` if D8 requires); register in master XML; optional `019` seed; add migration/constraint tests; verify rollback on a scratch DB.
- **Files expected to change:** `backend/src/main/resources/db/changelog/018-m3-staffing.sql` (new), `db.changelog-master.xml`, optional `019-m3-staffing-demo-seed.sql`, new test class under `backend/src/test/java/it/eng/wsm/skillmatrix/workforce/`.
- **Dependencies:** Phase 1 decisions D2 (statuses), D4 (fields), D8 (history/audit).
- **Deliverables:** applied schema on a clean DB; constraint test suite; rollback evidence.
- **Acceptance criteria:** all `001–018` apply on an empty DB; every constraint in section 7 rejects invalid data; rollback removes only Module 03 objects; no previously applied changeset modified.
- **Tests required:** migration/constraint tests (section 12.6); full existing `mvn test` still green.

### Phase 3 — Backend domain models and repositories
- **Objectives:** Entities/enums/repositories/config that exactly match the schema.
- **Tasks:** enums with candidate transition table; entities; repositories (incl. `findByIdForUpdate`, count/group queries, `ValidatedSkillReadRepository`); `StaffingProperties`; `StaffingMapper` skeleton.
- **Files expected to change:** new files listed in section 8.1 (enums/entity/repository/config/mapper); possibly `application.yml`.
- **Dependencies:** Phase 2.
- **Deliverables:** application boots with `ddl-auto=validate`; repository tests.
- **Acceptance criteria:** context starts against the migrated schema; lock query works; validated-skill projection returns only `VALIDATED`, non-null level, `ACTIVE` skills; transition table unit-tested.
- **Tests required:** repository integration tests (Zonky); enum/transition unit tests.

### Phase 4 — Staffing request APIs
- **Objectives:** Create/update/cancel/list/detail/summary with RBAC and audit.
- **Tasks:** DTOs + validation; `StaffingRequestService`; `StaffingSecuritySupport`; `StaffingRequestController` (endpoints 1–6); additions to `GlobalExceptionHandler` (409 mappings); audit calls; paging/sort whitelist.
- **Files expected to change:** `workforce/{dto,service,controller,mapper}/…Staffing…`, `exception/GlobalExceptionHandler.java`.
- **Dependencies:** Phase 3.
- **Deliverables:** FR-001/002/003/004/014/015/016 (request part)/017 (request part) working via MockMvc.
- **Acceptance criteria:** all FR acceptance criteria for those requirements; `403` for non-ADMIN/PMO tokens; audit row per mutation; no Module 01 file touched.
- **Tests required:** unit (validators, guards), integration (CRUD matrix, RBAC matrix, audit presence), contract check vs section 8.9.

### Phase 5 — Candidate matching engine
- **Objectives:** Correct, explainable, performant on-demand matching.
- **Tasks:** pure scoring function; `StaffingAvailabilityCalculator` (sweep); seniority lookup; `CandidateMatchingService`; endpoint 7; measure with a realistic data volume; document findings.
- **Files expected to change:** `CandidateMatchingService`, `StaffingAvailabilityCalculator`, `CandidateMatchResponseDto` (+nested), `StaffingCandidateController` (matches), `EmployeeWorkforceProfileRepository` (additive query) or new read repo.
- **Dependencies:** Phase 4; confirmed D5/D6 rules.
- **Deliverables:** FR-005/006/007.
- **Acceptance criteria:** worked example in section 5 reproduced exactly; availability equals brute-force day loop and is consistent with `ConflictDetectionService`; ≤ constant number of queries per call (assert via query-count test); only ADMIN/PMO.
- **Tests required:** table-driven unit tests; property test (sweep vs brute force); integration with seeded VALIDATED/DRAFT skills and allocations; RBAC; performance guard.

### Phase 6 — Candidate shortlisting and outcomes
- **Objectives:** Persisted shortlist with snapshots, exception notes, outcome transitions, history.
- **Tasks:** `StaffingCandidateService` (`addCandidate`, `updateOutcome`, `findByRequest`); endpoints 8–10 (and 12 if D8); history writes; audit snapshots without sensitive text.
- **Files expected to change:** `StaffingCandidateService`, candidate DTOs, controller, optional history entity/repo.
- **Dependencies:** Phase 5.
- **Deliverables:** FR-008/009/016.
- **Acceptance criteria:** duplicate → 409; non-recommended candidate requires note (service **and** DB); full transition matrix enforced; `ACCEPTED` cannot be set here; `FILLED`/`CANCELLED` request blocks mutations; cross-request IDOR blocked.
- **Tests required:** unit (transition matrix, note rule); integration (all error paths, audit/history rows); DB constraint tests; RBAC.

### Phase 7 — Allocation integration
- **Objectives:** Atomic accept → allocation → fill tracking with overfill protection.
- **Tasks:** `accept` in `StaffingCandidateService` (lock → validate → `AllocationService.create` → link → fill state → audit); employee-row lock (R-05); fill-state derivation; auto `FILLED`; response contract; ensure no allocation logic is duplicated.
- **Files expected to change:** `StaffingCandidateService`, `StaffingCandidateAcceptRequestDto`, repositories (count queries), controller (endpoint 11). **No change to `AllocationService`** unless a defect is found (then fix there, with Module 02 tests).
- **Dependencies:** Phase 6.
- **Deliverables:** FR-010/011/012/013.
- **Acceptance criteria:** conflict without override → 400 with `fieldErrors` and zero state change; override → `overrideFlag=true` and `OVERRIDE` audit; N accepts fill an N-resource request then block; two concurrent accepts on the last slot → exactly one succeeds; allocation visible in project allocations/availability/bench.
- **Tests required:** integration (happy, conflict, override, rollback, idempotency, concurrency with two threads); **Module 02 regression** (`Module02AcceptanceAutomationTest`, `WorkforceAllocationIntegrationTest`); Module 01 regression.

### Phase 8 — Frontend staffing dashboard and request management
- **Objectives:** Staffing navigation, dashboard, request list, form, detail (without matching).
- **Tasks:** types/enums; `staffingApi.ts`; pages (dashboard, list, form, detail); `AppRouter` + `Sidebar` + `StatusChip` edits; MSW handlers; route smoke cases; cancel dialog; fill progress.
- **Files expected to change:** see section 9.2 (types, api, 4 pages, feature components, `AppRouter.tsx`, `Sidebar.tsx`, `StatusChip.tsx`, `Workforce/Dashboard/index.tsx`, mocks, `automation.test.tsx`).
- **Dependencies:** Phase 4 contract (backend may still be in progress — use MSW); page-shape verification (section 9.2).
- **Deliverables:** FR-001/002/003/004/014/015 usable in the UI.
- **Acceptance criteria:** PMO/Admin can create, edit, cancel and list requests; other roles are redirected; validation, loading, empty and error states present; responsive at `xs`/`md`; `npm run lint`, `npm test`, `npm run build` green.
- **Tests required:** component/page tests (form validation, list filters, status guards), route-smoke per role, build/lint.

### Phase 9 — Candidate matching frontend
- **Objectives:** Matching page, shortlist/outcome management, acceptance flow.
- **Tasks:** `StaffingCandidatesPage`; `CandidateMatchCard`, chips/badges; `ExceptionNoteDialog`; shortlist tab on detail; `CandidateOutcomeDialog`; `AcceptCandidateDialog` (conflict + override); cache invalidation; read-only states for `FILLED`/`CANCELLED`.
- **Files expected to change:** `frontend/src/features/staffing/*`, `frontend/src/pages/Workforce/StaffingCandidates/index.tsx`, `StaffingRequestDetail/index.tsx`, `staffingApi.ts`, mocks.
- **Dependencies:** Phases 5, 6, 7, 8.
- **Deliverables:** FR-005…FR-013 usable end-to-end in the UI.
- **Acceptance criteria:** matched/missing/below-level skills, match %, recommended badge and availability render per spec; below-threshold shortlist demands a note; accept shows conflict details and ADMIN/PMO override; request flips to `FILLED` in the UI after the last accept; buttons disabled with explanation when not allowed.
- **Tests required:** component tests (badge thresholds, dialogs, transition menu), integration-style page tests with MSW (accept success/conflict/409), a11y role/name checks used by E2E.

### Phase 10 — Testing, regression, documentation and deployment
- **Objectives:** Prove it works, did not break Modules 01/02, and is documented and deployable.
- **Tasks:** complete test pyramid (section 12); new Playwright spec `e2e/m3-staffing.spec.ts` + helpers; full backend/frontend/E2E runs; update `docs/api/openapi.yaml` (add the 12 endpoints), `docs/architecture/rbac-matrix.md` (Module 03 section), `docs/db/data-model.md` cross-link, `docs/tasks/module-02/m2-data-model.md`/`epic-05-staffing.md` notes (moved to Module 03), `docs/automation/README.md` + `BROWSER_TESTS.md` (staffing now implemented), root `README.md` (module status), `docs/tasks/module-03/README.md` (status), optional `docs/tasks/module-03/demo-script.md`; confirm `podman/podman-compose.yml` needs no new env vars (config has defaults) and verify a clean-machine `podman compose up`.
- **Files expected to change:** `e2e/`, `docs/**`, root `README.md`, possibly `backend/src/test/**`, `frontend/src/**/*.test.tsx`.
- **Dependencies:** Phases 7 and 9.
- **Deliverables:** green regression evidence, updated documentation, demo walkthrough, release checklist signed.
- **Acceptance criteria:** every item in [section 14](#14-definition-of-done) checked with evidence; Module 01 + Module 02 suites green; docs match behaviour.
- **Tests required:** all of section 12, including E2E and clean-machine deployment.

---
## 12. Testing Strategy

**Current state (VERIFIED by inspection, nothing executed):** 3 backend test classes (Spring Boot + MockMvc + Zonky embedded PostgreSQL; **no pure unit tests exist yet**), Vitest + Testing Library + MSW on the frontend, 9 Playwright specs in `e2e/`. Module 03 adds tests at every layer; none exist today — all rows below are **Not started**.

**Test-data note:** no migration seeds `employee_skill` rows (section 2.3). Module 03 tests must create VALIDATED skill data themselves — via the real validation workflow (employee adds skill → submits → manager approves with a level, as `ValidationRequestService` requires) or via repository saves in test setup — and must use unique suffixes (as `WorkforceAllocationIntegrationTest` does) so tests do not collide. `Module02AcceptanceAutomationTest` uses `@DirtiesContext(AFTER_EACH_TEST_METHOD)`, which is slow; do not copy that.

### 12.1 Backend unit tests (PROPOSED — first pure unit tests in the repo)
| Target | Cases |
|---|---|
| Scoring function | Worked example in section 5; 79.99 / 80.00 boundary; zero matches; all matched; below-level skill scores 0 and is reported separately; custom weights; rounding HALF_UP; `missingMandatory` flag; threshold from config |
| `StaffingAvailabilityCalculator` | No allocations; partial overlap; allocation starting mid-range; ended before range; open-ended range (365 d horizon); 0.8 FTE; overlapping allocations; sweep == brute-force day loop (randomised); negative (override) availability |
| Candidate transition table | Every (from → to) pair: legal/illegal; `ACCEPTED` not settable via outcome endpoint |
| Request guards | Edit/cancel/shortlist allowed only when `OPEN`; `numberOfResources ≥ accepted`; project immutable once candidates exist |
| Validators | Dates, pct bounds, duplicate skills, note rules |

### 12.2 Backend integration tests (Zonky + MockMvc, PROPOSED)
`StaffingRequestIntegrationTest` (CRUD, filters, paging, sort whitelist), `StaffingMatchingIntegrationTest` (eligibility, VALIDATED-only, deprecated skill ignored, ordering/tie-break, availability over range, query-count guard), `StaffingCandidateIntegrationTest` (duplicates, exception notes, transitions, cross-request IDOR, audit/history rows), `StaffingAllocationIntegrationTest` (see 12.7). Shared helper `StaffingTestSupport` built on `support/IntegrationTestSupport` (`loginAndGetToken`, `createClient`, `createProject`, `createAllocation`, `findSkillIdByName`).

### 12.3 Frontend component/page tests (Vitest + Testing Library + MSW, PROPOSED)
- Form: required/range validation, duplicate-skill guard, server `fieldErrors` mapping, disabled fields in edit restrictions.
- List: filters, URL params, empty/loading/error states, pagination.
- Matching: card rendering (match %, Recommended at ≥80 and not below, matched/missing/below-level chips, availability warning), exception-note dialog required for below-threshold, already-shortlisted state.
- Outcome dialog: only legal next states offered; note required for `REJECTED`.
- Accept dialog: pre-fill, `400` conflict details, ADMIN/PMO override path, non-override roles never see override.
- `StatusChip` mapping for new statuses; route smoke per role in `src/automation/automation.test.tsx` (ADMIN/PMO render; LM/HRBP/HR/EMPLOYEE redirected to `/dashboard`).
- Run with `cd frontend && npm test`; lint `npm run lint`; type/build `npm run build`.

### 12.4 API (contract) tests
Per endpoint in 8.9: status codes, JSON shape (`jsonPath`), error body (`fieldErrors`), pagination metadata, 404 for unknown ids. Add the 12 paths to `docs/api/openapi.yaml` and verify they appear in the generated `/v3/api-docs`. Verify the real `Page` JSON shape once (section 9.2 note).

### 12.5 RBAC tests
Parametrised role × endpoint matrix using real JWTs for `admin`, `pmo.user`, `manager`, `hr`, `hrbp.user`, `employee` (existing demo users): expect `2xx` for ADMIN/PMO and `403` for all others on every endpoint (including `GET`s unless D7 grants read). Plus: low-privilege **valid** token rejected regardless of UI (AC3 analogue); IDOR (`candidateId` from another request); unauthenticated → `401`; override flag by non-ADMIN/PMO ignored/rejected.

### 12.6 Database migration tests
As section 7.8: clean-DB migration; constraint rejection tests (status/outcome checks, dates, counts, unique pairs, note check, accepted⇔allocation, unique allocation); entity-vs-schema validation (application context starts with `ddl-auto=validate`); rollback on a scratch database; re-run of Module 01/02 suites afterwards.

### 12.7 Allocation integration tests
| Scenario | Expected |
|---|---|
| Accept with free capacity | Allocation created (role/pct/dates per request), candidate `ACCEPTED` with `allocationId`, request partial or `FILLED`, allocation appears in `/api/projects/{id}/allocations`, availability drops by pct, audit rows for allocation **and** candidate |
| Accept causing overallocation, no override | `400` + `violatingDate/totalAllocationPct/capacityPct`; **no** candidate/request/allocation change |
| Same with override by PMO and reason | Created, `overrideFlag=true`, `OVERRIDE` audit |
| Override without reason / by non-ADMIN/PMO | `400` / `403` |
| Project `CLOSED` / employee not `ACTIVE` | `400` from `AllocationService`, nothing persisted |
| Last-slot race (2 threads) | Exactly one `2xx`, other `409`; `accepted == requested` |
| Accept twice on same candidate | Second call `409`; one allocation only |
| Accept on `FILLED`/`CANCELLED` | `409` |
| Failure after allocation creation (inject exception) | Full rollback (no orphan allocation) |

### 12.8 Module 01 regression
Run `Module01RegressionAutomationTest`, frontend suite, `e2e/m1-regression.spec.ts`, and the manual checklist in `docs/tasks/module-02/epic-09-deploy.md` (admin catalog CRUD; employee add skill + submit; manager approve; admin skill-matrix import). **Caution:** the checklist item "HR login + search employees **by skill**" depends on the skill filters that are a `TODO` in `EmployeeService.buildSpecification` — expect this item to be **NOT VERIFIED/failing independent of Module 03**; record it as a pre-existing gap in Phase 1 rather than attributing it to Module 03.

### 12.9 Module 02 regression
Run `Module02AcceptanceAutomationTest`, `WorkforceAllocationIntegrationTest`, `e2e/epic-0{1,2,3,4,6,8,9}-*.spec.ts`, and `./scripts/run-automation-tests.sh`. Specifically assert that allocations created via staffing behave identically to manual ones (history, audit, conflict rules, bench/availability, project detail list).

### 12.10 End-to-end workflows (Playwright, PROPOSED `e2e/m3-staffing.spec.ts`; follow `e2e/helpers/*` and the `stepPaced` pattern)
1. **Happy path:** PMO creates request (2 resources, 3 skills) → opens matches → shortlists two candidates → accepts both → request shows `FILLED`, project detail shows both allocations.
2. **Partial staffing:** accept one of two → progress shows 1/2, status `IN_PROGRESS`.
3. **Exception note:** below-threshold candidate requires note; shortlist then reject with note.
4. **Conflict & override:** candidate already 80% allocated; accept 30% → conflict shown; PMO overrides with reason.
5. **Cancel:** cancel with reason → request read-only, actions disabled.
6. **RBAC (UI):** LM, HRBP, HR, EMPLOYEE cannot reach `/workforce/staffing*` (redirect).
7. **API-level concurrency** is covered in 12.7 (not E2E).

### 12.11 Commands and exit criteria
```bash
cd backend && mvn test                                  # all backend tests
cd backend && mvn test -Dtest='Staffing*'               # Module 03 backend only (class names PROPOSED)
cd frontend && npm ci && npm run lint && npm test && npm run build
./scripts/run-automation-tests.sh                       # backend + frontend + build
./scripts/run-e2e-tests.sh                              # Playwright (needs stack)
```
Exit: all green; no skipped Module 03 tests; coverage of every FR acceptance criterion mapped to at least one automated test.

---

## 13. Risks and Dependencies

| ID | Risk / dependency | Likelihood · Impact | Mitigation | Phase |
|---|---|---|---|---|
| R-01 | **Missing or inconsistent data.** No seeded skills; many employees may have no VALIDATED skills; skill import creates `DRAFT` rows (and can set a manager level without validation); seniority codes only exist if workforce import ran and are free text | High · High | Show data-quality hints in UI ("n employees excluded: no validated skills"); count excluded employees in the matches response; seed demo data (D-optional `019`); allow exception-note adds; add Phase 1 data audit queries | 1, 5 |
| R-02 | **Availability limitations.** Single-date API today; **no leave data**; open-ended allocations; `allocation_pct` capped at 100 per row but totals can exceed capacity via override; capacity from `contract_fte` only | High · Medium | Range sweep + horizon config; document "leave not considered"; surface `availabilityAtStartPct` and min-over-range; label values as indicative; stakeholder sign-off (D6) | 5 |
| R-03 | **Skill validation dependency.** Only manager-validated skills count; behaviour when a VALIDATED skill is later edited/re-submitted is **NOT VERIFIED**; deprecated/inactive catalog skills; level scale differences vs engagement-skill levels (separate enum — do not merge) | Medium · High | Query only `VALIDATED` + non-null level + `ACTIVE` skill; snapshot at shortlist; verify edit-after-validation behaviour in Phase 1 by reading `EmployeeSkillService.update…`; never write M1 tables | 1, 5 |
| R-04 | **Allocation conflicts / rejection at accept time** (availability shown at shortlist time may be stale) | High · Medium | Re-validate at accept through `AllocationService`; show conflict details; PMO/Admin override with reason; warn in UI when snapshot is old | 7, 9 |
| R-05 | **Concurrent allocation of the same employee** from two requests (or manual vs staffing) — `AllocationService` has no locking | Medium · High | Lock `employee` row inside accept (PROPOSED), keep conflict check inside the same transaction; add race test; raise to Module 02 owners as a pre-existing weakness | 7 |
| R-06 | **Transaction consistency.** Catching a runtime exception from `AllocationService.create` inside the accept transaction → rollback-only/`UnexpectedRollbackException`; partial writes if staffing and allocation commit separately | Medium · High | Single `@Transactional` boundary; never swallow `AllocationService` exceptions; rollback test with injected failure; no `@Async`/events for accept | 7 |
| R-07 | **Authorization risks.** PMO sees validated skill data it cannot read via M1 API; IDOR across requests/candidates; reliance on UI hiding; workforce controllers have no `@PreAuthorize` today | Medium · High | `@PreAuthorize` + service assertion; request/candidate ownership check; RBAC matrix test with real tokens; privacy sign-off (D8); never return unvalidated data/comments | 4, 6 |
| R-08 | **Unconfirmed business rules** (all of section 5) — risk of rework | High · High | Rules isolated in config + one scoring function + one transition table; decisions logged in section 15; no schema column depends on an unconfirmed *value* (only on status sets and optional fields) | 1 |
| R-09 | **Audit exposure.** `GET /api/audit-logs` is unfiltered for PMO and HRBP (`AuditLogQueryService`), `audit_log` is immutable; sensitive free text written there cannot be removed | Medium · High | Do not store notes in audit JSON; audit minimal snapshots; use `staffing_candidate_history` (role-restricted) if timeline needed; raise a separate ticket to scope audit access for PMO/HRBP (needs stakeholder decision — touches Module 01/02 behaviour) | 6 |
| R-10 | **Module 02 acceptance gaps.** Epic 09 boxes all unchecked; `/workforce/allocations` missing; baseline test status unknown; docs/README drift | High · Medium | Phase 1 baseline run + gap log; decide route question; do not start Module 03 acceptance until baseline known; keep Module 03 changes additive | 1 |
| R-11 | **Matching performance** (in-memory over all active employees; `findInDateRange` fetches employee+project joins) | Medium · Medium | Lean projection queries, bulk loads, query-count test, measure with a realistic dataset (volume **NOT VERIFIED**); cap page size (default 20, max 100); consider caching only if measured necessary | 5 |
| R-12 | **Stale instructions cause wrong output** (`copilot-instructions.md` says next migration `007`, 4 roles) | High · Medium | Fix instructions in Phase 1; this planner states `018`; code review checklist item | 1 |
| R-13 | **Frontend drift** (flat vs nested page shape, `EmploymentStatus` enum mismatch, `errors` vs `fieldErrors` in the 400 toast builder in `axiosClient.ts`) | Medium · Low | Verify page shape once; use `ACTIVE` only; map `fieldErrors` locally in forms; do not "fix" shared files unless necessary | 8 |
| R-14 | **Seniority is free text** | High · Low | Informational only; exact-match; document; mapping table is a follow-up | 5 |
| R-15 | **Slow/flaky tests** (`@DirtiesContext` pattern, Playwright pacing) | Medium · Low | Unique-suffix data in shared context; unit tests for logic; E2E only for flows | 10 |
| R-16 | **Allocation changed/ended after acceptance** leaves request `FILLED` although capacity freed | Medium · Medium | Out of scope for v1 (D3); show allocation lifecycle on the candidate row; reporting hint; revisit after decision | 7 |
| R-17 | **Schema/entity mismatch or editing an applied changeset** (`ddl-auto=validate`, Liquibase checksums) | Low · High | Migrations and entities in one PR; never edit applied files; add new changeset for fixes; boot test | 2–3 |

**External dependencies:** stakeholder decisions D1–D8 (blocking for Phases 2, 5, 7); Module 01 validation data quality; Module 02 `AllocationService` stability; environment with Java 21 / Node 18+ / Maven 3.9+ / Podman for E2E.

---

## 14. Definition of Done

All items must be checked **with evidence** before Module 03 is called complete. (Items derive from `docs/tasks/module-03/README.md` §7 and sections 4–12.)

### Functional
- [ ] Authorised users can create, view, update and cancel staffing requests with validated inputs (FR-001/002/003/014).
- [ ] Requested skills (catalog id, level, mandatory/preferred, weight) can be defined; invalid/duplicate/inactive skills rejected (FR-004).
- [ ] Matching uses the **confirmed** skill, availability and seniority rules; only active employees and validated skills; Module 01 data untouched (FR-005/006/007).
- [ ] Matched skills, missing skills, below-level skills, match %, availability % and recommendation reasons are visible to users.
- [ ] Recommended badge shown at/above the confirmed threshold and is advisory only.
- [ ] Below-threshold candidates can be shortlisted only with an exception note; notes stored and access-controlled (FR-008).
- [ ] Candidate outcomes `PENDING`/`NEEDS_FOLLOW_UP`/`ACCEPTED`/`REJECTED` follow the confirmed transition rules (FR-009).
- [ ] Accepted candidates flow into allocation through `AllocationService` without duplicated logic; allocation linked to the candidate (FR-010/011).
- [ ] Multi-person requests correctly show partial and complete fill; `FILLED` set automatically; overfill impossible, including under concurrency (FR-012/013).
- [ ] Dashboard counts consistent with list data (FR-015).
- [ ] Change history/audit recorded for every mutation (FR-016).

### Security
- [ ] Every staffing endpoint rejects unauthorised roles in the **backend**, verified with real low-privilege tokens (FR-017).
- [ ] No candidate data (names, validated levels, notes) exposed to non-authorised roles; no sensitive text in `audit_log` or logs.
- [ ] Cross-request/candidate IDOR attempts rejected.

### Data and migrations
- [ ] `018-m3-staffing.sql` (and any conditional changesets) registered, rollback-capable, applied on a clean DB; `014` untouched; no applied changeset edited.
- [ ] All constraints in section 7 proven by tests; entities match schema (`ddl-auto=validate` boots).

### Quality
- [ ] Stakeholder-approved lifecycle and edge cases have automated tests.
- [ ] Backend unit + integration tests, frontend tests, RBAC tests, allocation integration tests, migration tests and the E2E workflows pass.
- [ ] **Module 01 regression** suites pass; **Module 02 regression** suites pass; pre-existing gaps (e.g. employee skill-filter TODO) recorded separately, not hidden.
- [ ] `npm run lint`, `npm run build` and `mvn test` green; no new warnings introduced.
- [ ] UI: loading, empty, error, responsive and accessibility behaviours verified (section 9.4).

### Documentation and deployment
- [ ] `docs/api/openapi.yaml`, `docs/architecture/rbac-matrix.md`, `docs/db/data-model.md` (cross-link), `docs/automation/*`, root `README.md`, `docs/tasks/module-03/README.md` updated.
- [ ] `.github/copilot-instructions.md` corrected (migration numbering, roles, Module 03 sources).
- [ ] Clean-machine `podman compose up` verified; any new configuration documented in `podman/README.md`.
- [ ] Every PROVISIONAL/PENDING item in sections 5 and 15 either confirmed or explicitly accepted as a known default.

---

## 15. Stakeholder Decisions

The eight questions came from `docs/tasks/module-03/README.md` §5. All were confirmed on 2026-12-03; the outcomes below supersede the earlier provisional suggestions and any contradictory draft details elsewhere in this planner.

<a id="decision-1"></a>
### Decision 1 — Demand trigger and ownership
- **Question (brief §5.1):** What event starts a demand request, and who owns it from submission to close?
- **Decision required:** Who may originate a request (PM/Delivery via PMO, PMO only, Admin) and who is accountable until `FILLED`/`CANCELLED`; whether the system records a "requested by" party distinct from the PMO user.
- **Why it matters:** Determines `created_by` vs a possible `requested_by` field, ownership-based visibility, and notifications. The documented flow (`optimal-spec.md` §5.1) has PM/Delivery sending demand to PMO, who records it.
- **Affected components:** `staffing_request` columns, `StaffingRequestService`, RBAC matrix, list filters ("my requests"), audit.
- **Recommended provisional approach:** PMO/Admin records every request; owner = creating user (`created_by`); no external requester field.
- **Confirmed outcome (2026-12-03):** PMO/Admin records each request; the creator owns it; no separate requester field.
- **Status:** DECIDED

<a id="decision-2"></a>
### Decision 2 — Statuses, transitions, approval
- **Question (§5.2):** Which statuses are needed, who can move between them, are approval states required?
- **Decision required:** Confirm `OPEN → FILLED` and `OPEN → CANCELLED` only; whether a pre-approval state (e.g. `DRAFT`/`PENDING_APPROVAL`) is needed (OQ-02 in `optimal-spec.md` §13); who can cancel.
- **Why it matters:** The status CHECK constraint, state machine, UI actions and audit semantics depend on it; adding a state later requires a new migration and rework.
- **Affected components:** `staffing_request.status` CHECK, `StaffingRequestStatus`, section 6, endpoints 4–5, `StatusChip`, dashboard.
- **Recommended provisional approach:** `OPEN`, `FILLED`, `CANCELLED`; no approval; ADMIN/PMO can cancel.
- **Confirmed outcome (2026-12-03):** `OPEN` on creation; first shortlist action transitions to `IN_PROGRESS`; final acceptance transitions to `FILLED`; cancellation is allowed from `OPEN` or `IN_PROGRESS`; no approval state.
- **Status:** DECIDED

<a id="decision-3"></a>
### Decision 3 — Partial fill, change, reopen, cancel-after-allocation
- **Question (§5.3):** Can requests be partially filled, changed after matching, reopened, or cancelled after some candidates are allocated?
- **Decision required:** Partial fill (assumed yes); edits after shortlisting (which fields); reopening `FILLED` (e.g. when an allocation ends early); behaviour of already-created allocations when a request is cancelled; handling of outstanding candidates.
- **Why it matters:** Drives edit restrictions, overfill invariants, the cancel flow, and whether Module 03 must listen to allocation changes.
- **Affected components:** `StaffingRequestService.update/cancel`, `StaffingCandidateService`, FR-002/003/012/013, UI restrictions, risk R-16.
- **Recommended provisional approach:** Partial fill allowed; edits allowed only while `OPEN` with the restrictions in 6.2; **no** reopen; cancelling does not touch allocations and is allowed while `OPEN` even if partially filled (warning shown).
- **Confirmed outcome (2026-12-03):** Partial fill is allowed; edits are allowed only while `OPEN`, with the accepted-count and project restrictions in 6.2; no reopen; cancellation is allowed from `OPEN` or `IN_PROGRESS`, including partially filled requests, with a warning; existing allocations are unchanged.
- **Status:** DECIDED

<a id="decision-4"></a>
### Decision 4 — Mandatory fields and extra data
- **Question (§5.4):** Which request fields are mandatory? Are location, priority, budget or other data needed beyond Epic 05 fields?
- **Decision required:** Final field list; mandatory vs optional; need for `range_code`, `allocation_pct` per resource, location, priority, budget; whether seniority is a controlled list.
- **Why it matters:** Schema columns/constraints and forms; MVP rule forbids adding fields beyond documented ones; free-text seniority prevents reliable comparison.
- **Affected components:** `staffing_request` DDL, DTO validation, form, list columns, matching seniority indicator.
- **Recommended provisional approach:** Required: project, role, resources, allocation % (default 100), start date, ≥1 skill. Optional: end date, seniority, range code, notes. No location/priority/budget.
- **Confirmed outcome (2026-12-03):** Required: project, role, resource count, allocation percentage, start date, and at least one requested skill. End date, seniority, range code, and notes are optional; no location, priority, or budget fields.
- **Status:** DECIDED

<a id="decision-5"></a>
### Decision 5 — Scoring rules, threshold, mandatory-skill blocking, levels, weights
- **Question (§5.5):** Does a missing mandatory skill block recommendation regardless of score? Are the 2:1 weights and 80% threshold acceptable? (Also from §4: how skill-level differences affect matches; whether per-skill weights override defaults.)
- **Decision required:** Confirm points (2/1), threshold (80), whether missing-mandatory blocks "Recommended", binary vs proportional level scoring, editable weights, role of seniority in score.
- **Why it matters:** Core ranking behaviour and acceptance tests; candidates shown as Recommended drive PMO decisions.
- **Affected components:** `CandidateMatchingService` scoring function, `StaffingProperties`, `staffing_request_skill.weight`, `MatchBadge`, FR-006, BR-001…010, test expectations.
- **Recommended provisional approach:** Points 2/1 and threshold 80 via config; missing mandatory does **not** block but is flagged (`missingMandatory`); binary level match with below-level shown; weights stored but read-only; seniority informational.
- **Confirmed outcome (2026-12-03):** Mandatory/preferred points are 2:1; threshold is 80%; a missing mandatory skill blocks `Recommended` regardless of score; levels are binary (below-level scores zero); weights are stored but not user-editable; seniority is informational only.
- **Status:** DECIDED

<a id="decision-6"></a>
### Decision 6 — Availability calculation
- **Question (§5.6):** How should availability be calculated for the requested dates, including future allocations and any data not currently represented in Module 02?
- **Decision required:** Point-in-time at start date vs minimum over the range vs average; treatment of open-ended requests/allocations; handling of leave (not modelled), notice periods, part-time employees (`contract_fte`), bench-only vs partially available; whether insufficient availability should exclude or only warn.
- **Why it matters:** Sorting and "fits" flags depend on it; leave data does not exist so results can overstate availability.
- **Affected components:** `StaffingAvailabilityCalculator`, FR-007, matches DTO, UI warnings, `app.staffing.open-ended-horizon-days`.
- **Recommended provisional approach:** Minimum availability over the request range (also show at-start), include future allocations, 365-day horizon for open-ended, warn but do not exclude; disclose "leave not considered".
- **Confirmed outcome (2026-12-03):** Use minimum availability over the requested date range and show availability at start; include future allocations; use a 365-day horizon for open-ended requests; leave is not modeled; warn but do not exclude candidates.
- **Status:** DECIDED

<a id="decision-7"></a>
### Decision 7 — Who can shortlist/accept/reject/add exception notes; acceptance semantics
- **Question (§5.7):** Who can shortlist, accept, reject, or add an exception note? Does acceptance immediately create an allocation or require another confirmation?
- **Decision required:** Role set per action (ADMIN/PMO only? LM or HRBP read/participate? HR read?), whether Line Managers/PMs are consulted in-app, immediate atomic accept+allocate vs two-step, whether to add `source_request_id` to `allocation`.
- **Why it matters:** RBAC matrix, endpoint design (one accept endpoint vs outcome + create), UI flow, and whether Module 02 tables change.
- **Affected components:** `StaffingSecuritySupport`, controllers, section 10, `AcceptCandidateDialog`, sidebar/route guards, `AllocationService` integration.
- **Recommended provisional approach:** ADMIN/PMO for all actions; acceptance atomically records outcome and creates the allocation after a pre-filled confirmation dialog; link via `staffing_candidate.allocation_id` (no change to `allocation`).
- **Confirmed outcome (2026-12-03):** ADMIN/PMO can perform all staffing actions. Acceptance uses a confirmation dialog and atomically creates the allocation through `AllocationService`; link it from the candidate without changing the allocation table.
- **Status:** DECIDED

<a id="decision-8"></a>
### Decision 8 — History, notifications, privacy, reporting
- **Question (§5.8):** What change history, notifications, privacy controls, and reporting are required for the first release?
- **Decision required:** Audit via `audit_log` only vs dedicated `staffing_candidate_history`; new audit actions (`CANCEL`/`ACCEPT`); in-app/email notifications (needs `notification.type` CHECK + enum change); exposure of validated skill levels and exception notes to PMO; retention; reporting (exports, dashboards beyond the summary); fate of audit-API access for PMO/HRBP (R-09).
- **Why it matters:** Optional tables/migrations (`m3:4`, `m3:5`), privacy compliance, additional scope/time.
- **Affected components:** section 7.5, `AuditService` usage, `AuditAction`, `AuditLog` page, `NotificationService`, matches DTO, FR-016/017.
- **Recommended provisional approach:** `audit_log` with minimal snapshots (no notes) + `staffing_candidate_history` for outcomes; reuse existing audit actions; **no** notifications and **no** exports in v1; matches expose only validated skill name/level to ADMIN/PMO; log the audit-access issue separately.
- **Confirmed outcome (2026-12-03):** Use minimal audit snapshots and candidate outcome history; reuse current audit actions; no notifications or exports; expose only validated skill names/levels to ADMIN/PMO; track the existing audit-access issue separately.
- **Status:** DECIDED

### Decision summary

| # | Topic | Blocks | Status |
|---|---|---|---|
| D1 | Demand trigger / ownership | Phase 2 (fields) | DECIDED |
| D2 | Statuses / approval | Phase 2 | DECIDED |
| D3 | Partial fill / reopen / cancel | Phases 4, 7 | DECIDED |
| D4 | Mandatory fields | Phase 2, 8 | DECIDED |
| D5 | Scoring rules | Phase 5 | DECIDED |
| D6 | Availability semantics | Phase 5 | DECIDED |
| D7 | Permissions / acceptance | Phases 4, 6, 7 | DECIDED |
| D8 | History / notifications / privacy | Phases 2, 6 | DECIDED |

---
## 16. Progress Tracking

**Legend.** `- [ ] Not started` · `- [x] Completed` (only with evidence) · "In progress" is indicated by the **Status** line of the phase (Markdown has no third checkbox state). Update the *Evidence* column in the log below whenever an item is ticked. **Do not tick anything without verification.**

### Overall status
| Phase | Status |
|---|---|
| Phase 1 — Repository inspection and requirements confirmation | **In progress** (D1–D8 confirmed; baseline checks blocked by missing tooling) |
| Phase 2 — Database design and Liquibase migrations | **Completed except rollback verification** (migration applied and constraint-tested on embedded PostgreSQL; rollback on a scratch DB not run) |
| Phase 3 — Backend domain models and repositories | **Completed** (backend) |
| Phase 4 — Staffing request APIs | **Completed** (backend) |
| Phase 5 — Candidate matching engine | **Completed except performance/query-count guard** (backend) |
| Phase 6 — Candidate shortlisting and outcomes | **Completed** (backend) |
| Phase 7 — Allocation integration | **Completed** (backend; no fault-injection test after allocation creation) |
| Phase 8 — Frontend staffing dashboard and request management | **In progress** (implemented against MSW; lint not green because of 3 pre-existing errors; not yet verified against the real backend) |
| Phase 9 — Candidate matching frontend | **In progress** (implemented against MSW; not yet verified against the real backend) |
| Phase 10 — Testing, regression, documentation, deployment | Not started |

### Phase 1 — Repository inspection and requirements confirmation  *(Status: In progress)*
- [x] Completed — Repository inspected and this planner drafted (evidence: source files listed in Appendix A were read on 2026-12-03; **no tests were executed**)
- [ ] Blocked — Baseline incomplete: Maven/JDK are absent, so backend/automation tests could not run. Frontend `npm ci` succeeded; lint fails on 3 existing unused imports, tests have 3 failures (42 passed), and build passes. Node 18 emitted engine warnings; E2E not run.
- [ ] Not started — Optional: run Playwright E2E baseline (`./scripts/run-e2e-tests.sh`)
- [ ] Not started — Walk Module 02 Epic 09 acceptance list; log gaps (incl. `/workforce/allocations`)
- [ ] Not started — Verify edit-after-validation behaviour of employee skills (R-03)
- [ ] Not started — Verify real `Page<T>` JSON shape (flat vs nested)
- [x] Completed — Stakeholder session: D1–D8 decided and recorded in section 15 and `docs/tasks/module-03/README.md`
- [x] Completed — Decide seeding (no `019`), seniority rule (informational exact text comparison), notifications (none), and staffing read access (ADMIN/PMO only)
- [x] Completed — Correct stale `.github/copilot-instructions.md` content (Module 03 source authority, migration numbering, roles, timestamp mapping, and error response)

### Phase 2 — Database design and Liquibase migrations  *(Status: Completed except rollback verification)*
- [x] Created — `018-m3-staffing.sql` changesets `m3:1`–`m3:4` (applied on embedded PostgreSQL 14.10 by every `@SpringBootTest`; entities validate against it with `ddl-auto=validate`)
- [x] Created — `m3:4` candidate history per D8; no `m3:5` audit-action changes needed
- [x] Registered — `018-m3-staffing.sql` in `db.changelog-master.xml`
- [x] Not required — Demo seed `019` (Phase 1 decision: no Module 03 demo seed)
- [x] Completed — Constraint/migration tests (evidence: `StaffingMigrationIntegrationTest`, 5 tests passed: tables, named constraints/unique index, request/skill/candidate/history rejections)
- [ ] Not started — Rollback verified on a scratch DB (`liquibase rollback-count` not run)

### Phase 3 — Backend domain models and repositories  *(Status: Completed)*
- [x] Completed — Enums incl. candidate transition table (evidence: `StaffingCandidateOutcomeTest`, every from→to pair)
- [x] Completed — Entities matching schema (evidence: context boots with `ddl-auto=validate`; all `Staffing*IntegrationTest` pass)
- [x] Completed — Repositories: `findByIdForUpdate` (PESSIMISTIC_WRITE + lock-timeout hint), grouped counts, `ValidatedSkillReadRepository`, lean allocation read repository, employee-row lock repository, seniority queries (additive on `EmployeeWorkforceProfileRepository`); exercised by the integration tests
- [x] Completed — `StaffingProperties` (`app.staffing.*` defaults in `application.yml`) + `StaffingMapper`
- [x] Completed — Boot test with `ddl-auto=validate`; repositories covered through the service-level integration tests (no standalone repository test class)

### Phase 4 — Staffing request APIs  *(Status: Completed)*
- [x] Completed — Request DTOs + validation (evidence: `StaffingRequestIntegrationTest.create_rejectsInvalidInput`)
- [x] Completed — `StaffingSecuritySupport` + `@PreAuthorize` (evidence: `StaffingRbacIntegrationTest`)
- [x] Completed — `StaffingRequestService` (create/update/cancel/list/detail/summary) (evidence: `StaffingRequestIntegrationTest`, 9 tests)
- [x] Completed — `StaffingRequestController` endpoints 1–6
- [x] Completed — `GlobalExceptionHandler` mappings: lock failure and data-integrity → 409; added malformed body / bad parameter → 400 so invalid enums no longer return 500
- [x] Completed — Unit + integration + RBAC tests (evidence: `mvn test` 73 tests, 0 failures)

### Phase 5 — Candidate matching engine  *(Status: Completed except performance/query-count guard)*
- [x] Completed — Pure scoring function + unit tests (evidence: `StaffingMatchScorerTest`: worked example, 79.99/80.00 boundary, missing mandatory blocks recommended, rounding)
- [x] Completed — `StaffingAvailabilityCalculator` + sweep-vs-brute-force test (evidence: `StaffingAvailabilityCalculatorTest`, 500 randomised rounds)
- [x] Completed — Seniority lookup (informational EXACT/DIFFERENT/UNKNOWN; `StaffingMatchingIntegrationTest`)
- [x] Completed — `CandidateMatchingService` + `/matches` endpoint (evidence: `StaffingMatchingIntegrationTest`, 5 tests)
- [x] Completed — Integration and RBAC tests
- [ ] Not started — Performance / query-count guard with realistic headcount (not measured)

### Phase 6 — Candidate shortlisting and outcomes  *(Status: Completed)*
- [x] Completed — `StaffingCandidateService.addCandidate` (snapshot + exception note rule)
- [x] Completed — `updateOutcome` with transition table
- [x] Completed — Endpoints 8–10 and 12 (history, newest first)
- [x] Completed — History/audit writes without sensitive text (evidence: `StaffingCandidateIntegrationTest.auditSnapshots_neverContainNotesOrSkillLevels`)
- [x] Completed — Unit + integration + constraint + RBAC/IDOR tests (evidence: `StaffingCandidateIntegrationTest`, `StaffingMigrationIntegrationTest`, `StaffingRbacIntegrationTest`)

### Phase 7 — Allocation integration  *(Status: Completed; no fault-injection test)*
- [x] Completed — `accept` (lock → validate → `AllocationService.create` → link → fill state → audit)
- [x] Completed — Employee-row lock (R-05) and overfill protection (evidence: two-thread tests for the last slot and for one employee across two requests)
- [x] Completed — Endpoint 11 and response contract
- [x] Completed — Allocation integration tests: happy path/FILLED, conflict (400, no staffing state left), override with reason, double accept, rejected candidate, inactive employee / closed project, concurrency (evidence: `StaffingAllocationIntegrationTest`, 9 tests). A deliberately injected failure after allocation creation is **not** tested.
- [x] Completed — Module 01 + Module 02 regression re-run (evidence: `mvn test` — `Module01RegressionAutomationTest` 7, `Module02AcceptanceAutomationTest` 5, `WorkforceAllocationIntegrationTest` 3, all passed; baseline before changes was also 15/15)

### Phase 8 — Frontend staffing dashboard and request management  *(Status: In progress)*
- [x] Completed — Types/enums + `staffingApi.ts` (evidence: `types/staffing.types.ts`, `types/enums.ts`, `features/staffing/staffingApi.ts`; `tsc -b` and `npm run build` pass; hooks exercised by MSW page tests)
- [x] Completed — Routes, sidebar, `StatusChip` updates (evidence: 6 lazy routes under `ProtectedRoute` ADMIN/PMO; route-smoke + redirect cases and `StatusChip.test.tsx` pass)
- [x] Completed — Dashboard, list, form, detail pages (evidence: page tests for list/form/detail pass; screens not visually inspected in a browser)
- [x] Completed — MSW handlers + route-smoke cases (evidence: `mocks/staffingHandlers.ts`; `automation.test.tsx` ADMIN/PMO render, LM/HR/HRBP/EMPLOYEE redirected)
- [ ] In progress — Component tests; lint/test/build green (tests 117/117 and build pass; `npm run lint` still reports the 3 pre-existing unused-import errors, 0 new)
- [x] Completed — Page-shape check, static only: `SkillMatrixApplication` sets `@EnableSpringDataWebSupport(pageSerializationMode = VIA_DTO)` and `openapi.yaml` documents `PageMeta`, so `Page<T>` is nested `{content, page:{…}}`; `readPageMeta` accepts nested and flat. Runtime response not captured.

### Phase 9 — Candidate matching frontend  *(Status: In progress)*
- [x] Completed — Matching page + candidate cards/chips/badges (evidence: `StaffingCandidates.test.tsx`)
- [x] Completed — Exception-note dialog and shortlist tab (evidence: `staffingComponents.test.tsx`, `StaffingCandidates.test.tsx`, `StaffingRequestDetail.test.tsx`)
- [x] Completed — Outcome dialog (evidence: `staffingComponents.test.tsx`, `StaffingRequestDetail.test.tsx`)
- [x] Completed — Accept dialog (conflict + override) (evidence: `AcceptCandidateDialog.test.tsx`; accept → FILLED flow in `StaffingRequestDetail.test.tsx`)
- [x] Completed — Component/page tests with MSW (evidence: 6 new test files; full `npm test` 117/117). Not verified against the real backend.

### Phase 10 — Testing, regression, documentation and deployment  *(Status: Not started)*
- [ ] Not started — E2E spec `e2e/m3-staffing.spec.ts` + helpers
- [ ] Not started — Full backend, frontend and E2E runs green
- [ ] Not started — Module 01 and Module 02 regression evidence recorded
- [ ] Not started — OpenAPI, RBAC matrix, data-model cross-link, automation docs, root README updated
- [ ] Not started — Clean-machine `podman compose up` verified
- [ ] Not started — Definition of Done (section 14) fully evidenced

### Progress log
| Date | Entry | Evidence |
|---|---|---|
| 2026-12-03 | Planner drafted from repository inspection (docs + source). No application code modified; no tests executed. | This document; Appendix A |
| 2026-12-03 | Stakeholder decisions D1–D8 and related Phase 1 choices confirmed; began Phase 2 with the reversible schema migration. | This document §15; `018-m3-staffing.sql`; `db.changelog-master.xml` |
| 2026-12-03 | Baseline: frontend dependency restore and build passed; lint failed on 3 unused imports; 3 frontend tests failed (42 passed). Backend tests could not run because Maven/JDK are absent. | `npm ci`, `npm run lint`, `npm test`, `npm run build`; `mvn test` command unavailable |
| 2026-12-03 | Static migration check passed: four sequential changesets each have a rollback; master XML parses and includes the migration. Database apply/rollback remain unverified. | PowerShell migration structure check |
| 2026-12-03 | Frontend Phases 8–9 implemented against the MSW mock of the staffing contract. `npm test` 17 files / 117 tests passed; `npm run build` passed; `npm run lint` shows only the 3 pre-existing unused-import errors. Not exercised against the real backend or in a browser. | `npm test`, `npm run lint`, `npm run build` in `frontend/` |

| 2026-12-03 | Backend Phases 2–7 implemented (JDK 21.0.13 / Maven 3.10.2 installed via scoop). Baseline before changes: 15 tests passed (Module01 7, Module02 5, WorkforceAllocation 3). After: `mvn test` ran 73 tests (15 existing + 58 new: 22 unit, 36 integration on Zonky PostgreSQL 14.10), 0 failures. OpenAPI paths/schemas and the RBAC matrix section added. Backend not exercised from the real frontend; rollback, query-count and fault-injection tests not done. | `cd backend; mvn test` (BUILD SUCCESS); `StaffingMatchScorerTest`, `StaffingAvailabilityCalculatorTest`, `StaffingCandidateOutcomeTest`, `Staffing*IntegrationTest`; `docs/api/openapi.yaml` (YAML parsed, all `$ref` resolve); `docs/architecture/rbac-matrix.md` |

---

## Appendix A — Repository evidence index

| Finding | File(s) inspected |
|---|---|
| Last changeset is `017`; `014` used; two `012-*` files | `backend/src/main/resources/db/changelog/db.changelog-master.xml`, `…/014-m2-engagement-skill.sql`, `…/017-m2-audit-actions.sql` |
| Changeset/DDL conventions | `docs/db/liquibase-conventions.md`, `…/013-m2-allocation.sql`, `…/016-m2-governance-notify.sql`, `…/001-create-schema.sql`, `…/003-knowledge-level-table.sql` |
| User role CHECK includes PMO/HRBP; demo users | `…/011-m2-foundation.sql`, `…/017-m2-audit-actions.sql` |
| `allocation` schema, `allocation_pct ≤ 100`, no request link | `…/013-m2-allocation.sql`, `backend/src/main/java/it/eng/wsm/skillmatrix/workforce/entity/Allocation.java` |
| Allocation business rules, override, history, audit | `…/workforce/service/AllocationService.java`, `ConflictDetectionService.java`, `AllocationLifecycleSupport.java`, `…/workforce/dto/request/AllocationRequestDto.java` |
| Availability point-in-time, package-private helpers | `…/workforce/service/AvailabilityService.java`, `BenchService.java`, `…/workforce/controller/WorkforceController.java` |
| Roles and scope | `…/enums/UserRole.java`, `…/common/ScopeService.java`, `…/workforce/service/WorkforceSecuritySupport.java` |
| PMO cannot read employee skills via M1 API | `…/controller/EmployeeSkillController.java` |
| Audit API unfiltered for PMO/HRBP; `AuditAction` values | `…/service/AuditLogQueryService.java`, `…/controller/AuditLogController.java`, `…/enums/AuditAction.java`, `…/service/AuditService.java` |
| Validated-skill semantics | `…/service/ValidationRequestService.java`, `…/dto/request/ApproveItemRequestDto.java`, `…/entity/EmployeeSkill.java`, `…/repository/EmployeeSkillRepository.java`, `…/service/ImportService.java` |
| Employee list skill filters are TODO | `…/service/EmployeeService.java` (`buildSpecification`) |
| Seniority storage/writer | `…/workforce/entity/EmployeeWorkforceProfile.java`, `…/repository/EmployeeWorkforceProfileRepository.java`, `…/service/WorkforceImportService.java` |
| Error handling shape and gaps | `…/exception/GlobalExceptionHandler.java`, `ApiErrorResponse.java` |
| Security config / method security / context path | `…/config/SecurityConfig.java`, `backend/src/main/resources/application.yml` |
| No locking/versioning | repository-wide search of `backend/src/main/java` (`@Version`, `@Lock`, `FOR UPDATE`) |
| JSONB entity mapping precedent | `…/workforce/entity/WorkflowRequest.java` |
| Service-to-service reuse precedent | `…/workforce/service/WorkflowService.java` |
| Frontend routes / guards / nav | `frontend/src/router/AppRouter.tsx`, `ProtectedRoute.tsx`, `frontend/src/layout/Sidebar.tsx` |
| Frontend API/HTTP/auth patterns | `frontend/src/features/allocation/allocationApi.ts`, `frontend/src/features/workforce/workforceApi.ts`, `frontend/src/api/axiosClient.ts`, `frontend/src/store/authStore.ts` |
| Reusable UI | `frontend/src/components/**`, `frontend/src/features/allocation/AllocationCreateDialog.tsx`, `frontend/src/pages/Workforce/ProjectDetail/index.tsx`, `…/Dashboard/index.tsx`, `…/Availability/index.tsx` |
| Frontend enum/page-shape drift | `frontend/src/types/enums.ts`, `frontend/src/types/pagination.types.ts`, `frontend/src/features/employee/employeeApi.ts`, `frontend/src/mocks/workforceHandlers.ts` |
| Test infrastructure | `backend/src/test/java/it/eng/wsm/skillmatrix/**`, `frontend/src/automation/automation.test.tsx`, `frontend/src/router/AppRouter.test.tsx`, `frontend/src/test/renderWithProviders.tsx`, `e2e/*.spec.ts`, `docs/automation/README.md` |
| Module docs | `docs/tasks/module-03/README.md`, `docs/tasks/module-02/README.md`, `epic-05-staffing.md`, `epic-09-deploy.md`, `m2-api-scope.md`, `m2-data-model.md`, `m2-open-questions.md`, `optimal-spec.md`, `docs/architecture/rbac-matrix.md`, `docs/api/openapi.yaml`, `.github/copilot-instructions.md` |

## Appendix B — Existing code reuse map

| Need in Module 03 | Reuse (existing, VERIFIED) | Caveat |
|---|---|---|
| Create allocation | `AllocationService.create(AllocationRequestDto)` | Uses `SecurityContext` user; class-level `@Transactional`; don't swallow its exceptions |
| Conflict detection | `ConflictDetectionService.check(...)` (via `AllocationService`) | `noRollbackFor = AllocationConflictException`; daily loop, 365-day open-ended horizon |
| Capacity / active-on-date | `AvailabilityService.computeCapacityPct`, `AllocationLifecycleSupport.isActiveOnDate`, `AllocationRepository.findInDateRange` | Helpers are package-private → keep new services in `workforce.service` |
| Current user / catalog access | `WorkforceSecuritySupport.resolveCurrentUser`, `canWriteWorkforceCatalog` | Add a separate staffing support class rather than editing this one |
| Org scope | `ScopeService.isOrgWide`, `canAccessEmployee` | ADMIN/PMO/HR are org-wide |
| Project validation | `ProjectRepository`, `ProjectService.findProjectOrThrow` (package-private), `ProjectStatus` ACTIVE/PIPELINE/CLOSED | |
| Audit | `AuditService.logWorkforceAction(entityName, id, action, user, old, new, comment)` | Audit API unfiltered for PMO/HRBP (R-09) |
| Error mapping | `GlobalExceptionHandler` | Add locking/integrity → 409 |
| Mapping | MapStruct `componentModel="spring"` pattern (`AllocationMapper`) | |
| JSON column | `@JdbcTypeCode(SqlTypes.JSON)` + `columnDefinition="jsonb"` (`WorkflowRequest.payload`) | |
| Pagination/filters | `ProjectController`/`ProjectService.findAll` (`Specification` + `Pageable`) | |
| Test scaffolding | `IntegrationTestSupport`, `TestSeedData`, Zonky `@AutoConfigureEmbeddedDatabase` | No seeded skills |
| Frontend list/page shell | `DataTable`, `WorkforcePageHeader`, `StatusChip`, `ProjectDetail` page pattern | `StatusChip` map needs new statuses |
| Frontend forms | `SkillPickerDialog`, `LevelSelect`, `DateField`, `CommentField`, `AllocationCreateDialog` (pattern) | No form library in use |
| Conflict UX | `parseAllocationConflict`, override reason pattern | Override only ADMIN/PMO |
| Project/skill lookups | `useProjects`, `useProject`, `useSkills` | |
| Test harness | `renderWithProviders`, MSW `handlers.ts` + `workforceHandlers.ts`, `automation.test.tsx` route table | Register new handlers in `handlers.ts` |

---

*End of planner. This document describes **proposed** work only; no Module 03 implementation exists in the repository.*





