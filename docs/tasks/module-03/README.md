# Module 03 — Demand Management & Staffing Tracking

Implementation brief based on the Module 03 workshop slide and the deferred
Module 02 staffing design. This document distinguishes code that is present
from acceptance work that still needs verification.

## 1. Current product baseline

### Module 01 — Skill Matrix & Competency Management

The current frontend and backend include:

- Authentication and role-based access.
- Employee directory and employee detail.
- Skill catalog and skill categories.
- Employee self-reported skills and manager validation requests.
- Team views, certifications, and dashboards.
- Skill-matrix import/export and audit-log views.

These are visible in the existing [frontend routes](../../../frontend/src/router/AppRouter.tsx)
and the backend controllers under
[`backend/src/main/java/.../controller`](../../../backend/src/main/java/it/eng/wsm/skillmatrix/controller).

### Module 02 — Workforce Management & Resource Allocation

Module 02 implementation is present in the codebase, including:

- Clients, projects, project managers, and horizontal/vertical organization data.
- Employee org assignments.
- Allocations, allocation history/comments, and engagement skills.
- Availability and bench views.
- Workforce import, governance workflows, notifications, and Workday sync endpoints.
- Employee assignment history.

The frontend includes workforce dashboard, project list/detail, bench, availability,
import, and workflow pages. The backend has corresponding workforce controllers
and database changesets through `017-m2-audit-actions.sql`.

**Status caveat:** the root README still describes Module 02 as planned, while
the application code contains Module 02 pages, APIs, and database changesets.
The Module 02 deployment checklist also contains unchecked acceptance and
verification items. Treat the features above as present in code, not as proof
that every acceptance criterion has passed. See the [Module 02 plan](../module-02/README.md)
and [Epic 09 acceptance checklist](../module-02/epic-09-deploy.md).

## 2. Known gaps

### Deferred Module 02 features to implement in Module 03

The Module 02 plan explicitly deferred:

- Staffing/demand request management.
- Candidate matching and shortlisting.
- Leave requests and leave-based capacity forecasting.

Module 03 should focus on the first two. Leave requests and leave-based
forecasting remain out of scope unless stakeholders add them. The original
[Epic 05 staffing design](../module-02/epic-05-staffing.md) is the starting
functional reference.

### Module 02 items to verify separately

Before calling Modules 01 and 02 complete, verify the unchecked Module 02
acceptance criteria, including allocation conflict/override behavior, RBAC,
audit immutability, import validation, M1 regression, and a clean-machine
deployment. The documented `/workforce/allocations` route is not present in
the current route table; confirm whether allocation management is intentionally
provided through project detail or whether that route is still needed.

## 3. Module 03 objective

Let PMO/Admin users record staffing demand, find suitable available employees
using validated Module 01 skills and Module 02 availability, track candidate
outcomes, and hand accepted candidates into the existing allocation flow.

Do not build a full CV/interview/recruitment system. The existing Epic 05 design
keeps CV exchange and interviews outside the application and records only the
staffing outcome.

## 4. Module 03 scope

### Staffing requests

- PMO/Admin can create, view, update, and cancel a staffing request.
- Capture project, role, number of resources, seniority, date range, and
  requested skills.
- For each requested skill, record required level, mandatory/preferred flag,
  and scoring weight.
- Track filled headcount so a multi-person request can be partially filled.
- Confirmed lifecycle: `OPEN` on creation; `IN_PROGRESS` after the first
  candidate is shortlisted; `FILLED` after the final required acceptance; or
  `CANCELLED` from `OPEN` or `IN_PROGRESS`.

### Candidate matching and shortlist

- Match against active employees with validated Module 01 skill data.
- Show match percentage, matched skills, missing skills, availability
  percentage, and seniority match.
- Sort by match score descending, then availability descending.
- Mark candidates at or above 80% as **Recommended**, except that a missing
  mandatory skill always blocks the recommendation; this is not a hard filter.
- Allow an authorized user to shortlist a candidate who is not recommended only
  with an exception note.
- Track candidate outcomes: `PENDING`, `NEEDS_FOLLOW_UP`, `ACCEPTED`, or
  `REJECTED`.
- On acceptance, start the existing allocation flow with employee, project,
  dates, and source request pre-filled. Track partial fill while the request is
  `IN_PROGRESS`; mark it `FILLED` when its requested headcount has been allocated.

### Confirmed matching rule
The approved MVP rule is:

```text
skill points: mandatory = 2, preferred = 1
match percentage = points for matched skills / points for all requested skills * 100
Recommended = match percentage >= 80% AND no mandatory skill is missing
```

Skill-level matching is binary: a validated level at or above the required
level earns the skill's points; a lower or absent level earns zero. Weights are
not user-editable. Seniority is informational and does not affect the score.

## 5. Confirmed stakeholder decisions (2026-12-03)

The following decisions are approved for the MVP and are recorded in detail in
the [implementation planner](./PLANNER.md):

1. **Origin and ownership:** PMO/Admin records each request; the creator owns
   it. There is no separate requester field.
2. **Lifecycle:** `OPEN` on creation; the first shortlist action moves it to
   `IN_PROGRESS`; final acceptance moves it to `FILLED`; cancellation is
   allowed from `OPEN` or `IN_PROGRESS`. No approval state or reopening.
3. **Partial fill and edits:** Partial fill is allowed. Edits are allowed only
   while `OPEN`, subject to accepted-count and project restrictions. Cancelling
   a partially filled request warns the user and leaves existing allocations
   unchanged.
4. **Fields:** Project, role, resource count, allocation percentage, start
   date, and at least one requested skill are required. End date, seniority,
   range code, and notes are optional. Location, priority, and budget are out
   of scope.
5. **Matching:** Mandatory/preferred skills are weighted 2:1; the threshold is
   80%; missing a mandatory skill blocks **Recommended** regardless of score.
   Skill levels match as a binary threshold; weights are not user-editable;
   seniority is informational.
6. **Availability:** Use minimum availability over the requested date range
   and show availability at the start; include future allocations; use a
   365-day horizon for open-ended requests. Leave is not modeled; availability
   is a warning, not an exclusion.
7. **Permissions and acceptance:** ADMIN/PMO only for staffing actions.
   Acceptance is confirmed in the UI and atomically creates the allocation
   through the existing `AllocationService`; the candidate links to it and the
   allocation schema is unchanged.
8. **History and privacy:** Use minimal audit snapshots and candidate outcome
   history, reuse existing audit actions, and add no notifications or exports.
   Only ADMIN/PMO see validated skill names/levels. Track the existing
   audit-access issue separately.
9. **Other Phase 1 choices:** No Module 03 demo seed; seniority uses exact
   informational text comparison; allocation management remains in Project
   detail (no `/workforce/allocations` route).

## 6. Implementation sequence

1. Confirm the lifecycle, permissions, required fields, match rules, and
   acceptance scenarios with stakeholders.
2. Add Liquibase tables for staffing requests, requested skills, and candidates.
   Use the next changeset number after the current `017` changeset; do not reuse
   the old deferred `014-m2-staffing.sql` number.
3. Add entities, repositories, DTOs, validation, services, authorization, and
   controllers. Keep Module 01 skill data read-only.
4. Add request-list/form and candidate-match/shortlist pages under
   `/workforce/staffing`, protected for the agreed roles.
5. Connect candidate acceptance to the existing allocation service and update
   the request's filled count/status consistently.
6. Add focused backend and frontend tests, update API/RBAC documentation, then
   verify Module 01 and Module 02 regression scenarios.

## 7. Definition of done

- Authorized users can create and manage requests with validated inputs.
- Candidate matching uses the agreed skill, availability, and seniority rules.
- Matched/missing skills and recommendation reasons are visible to users.
- Below-threshold exceptions and candidate outcomes are recorded.
- Accepted candidates flow into allocation without duplicating allocation logic.
- Multi-person requests correctly track partial and complete fill.
- Unauthorized requests are rejected by the backend, not only hidden in the UI.
- Stakeholder-approved lifecycle and edge cases have automated tests.
- Module 01 and Module 02 regression checks still pass.

## References

- [Module 02 overview](../module-02/README.md)
- [Deferred Epic 05 staffing design](../module-02/epic-05-staffing.md)
- [Module 02 API scope](../module-02/m2-api-scope.md)
- [Module 02 data model](../module-02/m2-data-model.md)
- [Module 02 deployment acceptance criteria](../module-02/epic-09-deploy.md)
- [Application route table](../../../frontend/src/router/AppRouter.tsx)
- [Liquibase changelog master](../../../backend/src/main/resources/db/changelog/db.changelog-master.xml)
