# Epic 02 — Clients, Org Structure & Projects

**Priority:** P0 · **Days:** 2–3 · **Branch:** `feat/m2-epic-02-projects`  
**Spec refs:** §3.1 (classification), §7 (Client, Project), §9 (APIs)

---

## Goal

PMO can manage clients (with vertical classification), horizontal org tree, project managers, and projects linked to client + PM + horizontal node.

---

## Dependencies

- Epic 01 (roles, RBAC, router)

**Blocks:** Epic 03 (allocations need projects)

---

## Module 01 changes

None beyond Epic 01.

---

## Acceptance criteria

- [ ] PMO can create a client with `vertical_n1`, `vertical_n2`
- [ ] PMO can manage `horizontal_node` tree (depth 2–3)
- [ ] **Seed data:** `horizontal_node` tree and vertical taxonomy loaded from [`Structure.xlsx`](./Structure.xlsx)
- [ ] PMO can register a `project_manager` (links to `employee`)
- [ ] PMO can create a project: client, PM, horizontal node, dates, code
- [ ] PMO can assign employees to horizontal/vertical structures with start/end dates
- [ ] HR and HR BP can view (read-only)
- [ ] LM and Employee cannot write (403)
- [ ] Audit log records create/update

---

## Backend tasks

### Database
- [ ] Create `012-m2-org-project.sql` — see [m2-data-model.md](./m2-data-model.md)
- [ ] Tables: `horizontal_node`, `project_manager`, `client`, `project`, `employee_horizontal_assignment`, `employee_vertical_assignment`
- [ ] Indexes on `project.client_id`, `project.project_manager_id`, `project.horizontal_node_id`, `project.code`
- [ ] Create `012-m2-org-structure-seed.sql` — seed from [`Structure.xlsx`](./Structure.xlsx):
  - **Horizontal:** parse sheet `Horisontal` — forward-fill N-1/N-2/N-3, strip ` (LEADER)` suffixes, insert `horizontal_node` tree
  - **Vertical taxonomy:** parse sheet `Vertical` — forward-fill N-1/N-2; expose as dropdown options (backend constants or `GET /api/vertical-taxonomy` reading seed list)
  - Reference file committed at `docs/tasks/module-02/Structure.xlsx`

### Entities & repositories
- [ ] `HorizontalNode`, `ProjectManager`, `Client`, `Project`, `EmployeeHorizontalAssignment`, `EmployeeVerticalAssignment`
- [ ] Repositories with tree query for `horizontal_node`

### Services
- [ ] `HorizontalNodeService` — CRUD tree, prevent orphan projects on delete
- [ ] `ProjectManagerService` — CRUD, one profile per employee
- [ ] `ClientService`, `ProjectService` — CRUD with FK validation
- [ ] `EmployeeOrgAssignmentService` — horizontal + vertical dated assignments
- [ ] Close project: `status = CLOSED`

### Controllers
- [ ] `/api/clients`, `/api/projects` (existing paths, updated DTOs)
- [ ] `/api/horizontal-nodes` — GET tree, POST/PUT nodes
- [ ] `/api/project-managers` — CRUD
- [ ] `/api/employees/{id}/horizontal-assignments`, `/api/employees/{id}/vertical-assignments`

---

## Frontend tasks

- [ ] Client form: name, vertical_n1, vertical_n2 dropdowns (values from Structure.xlsx Vertical sheet)
- [ ] Horizontal org admin page: tree editor (L1 → L2 → L3)
- [ ] Project form:
  - Client select (shows vertical)
  - Project Manager select (employee-backed)
  - Horizontal node picker (leaf)
  - Code, country, dates, notes
- [ ] Project list: name, client, vertical (from client), PM name, horizontal, status
- [ ] Employee detail: horizontal + vertical assignment history with dates

---

## Technical notes

- Vertical lives on **client** — projects inherit via `client_id`; allowed values seeded from Structure.xlsx `Vertical` sheet
- Horizontal is a **normalized tree** — projects link to leaf `horizontal_node_id`; seeded from Structure.xlsx `Horisontal` sheet
- **`employee.organization_unit` ≠ `horizontal_node`** — separate dimensions; do not conflate in ScopeService or UI
- PM is always a person: `project_manager.employee_id` → `employee`
- `project.code` UNIQUE — used in import duplicate detection

---

## Detailed checklist

See [week-1.md](./week-1.md) Day 2.
