---
name: security-audit
description: >-
  ENCG ERP security audit playbook (Differential Review, Sharp Edges, Insecure Defaults,
  Variant Analysis & Supply Chain Audit) for Laravel APIs, Spatie RBAC, React routes,
  and Moroccan CNDP Loi 09-08 compliance. Use when auditing PRs, adding new roles/routes,
  reviewing auth/permissions, or fixing a security bug.
---

# ENCG ERP Security Audit Playbook

## 1. Differential Review (On Every Code Change)
Before approving or shipping any route, controller, or React page:
1. **Route Placement & Middleware**: Verify every new route is in the right modular file (`backend/routes/api/student.php`, `professor.php`, `admin.php`, `shared.php`, `auth.php`) and protected by explicit `auth:sanctum`, `institution.context`, and `role:...` middleware.
2. **Frontend + Backend Parity**: Never rely on hiding a sidebar link alone. Enforce access in BOTH `frontend/src/app/routes/RootRouter.tsx` (`ProtectedRoute` / role allowlists) AND Laravel middleware/controller guards.
3. **Mass Assignment & Privilege Escalation**:
   - Never allow non-manager endpoints to accept `status`, `roles`, `permissions`, `is_active`, `is_archived`, or `admin_note` from JSON bodies.
   - Always check ownership (`club_id`, `student_id`, `institution_id`) explicitly for non-admin actors.

## 2. Sharp Edges & Insecure Defaults
Check for these high-risk patterns in ENCG ERP:
- **Student/Staff Role Bleed**: Ensure isolated roles (`communication-clubs`, `library-manager`, `discipline-committee`) are excluded from `SCOLARITE_ROLES` and `/students` routes.
- **Public Endpoints (`/api/public/...`)**:
  - Apply strict throttling (`throttle:30,1` or stricter).
  - Sanitize all user-supplied text with `strip_tags(trim(...))`.
  - Never expose internal budgets, invoices, admin notes, or PII on public/host-scanner endpoints.
- **File Uploads**: Validate explicit `mimes:` and `max:` size; store outside executable paths (`public` disk for public posters/logos, `local`/`private` for sensitive documents).
- **Exceptions**: Never leak raw SQL (`SQLSTATE`), stack traces, or vendor paths in production API responses (`backend/bootstrap/app.php`).

## 3. Variant Analysis (After Fixing Any Bug)
Whenever a security or logic bug is found (e.g., missing club ownership check, wrong route group, unguarded JSON field):
1. Search all sibling endpoints in the same controller and related controllers for the exact same pattern.
2. Fix all variants in the same pass before running tests.

## 4. Supply Chain & Dependency Audit
Run both audits inside Docker before pushing:
- Backend: `docker exec encg_backend composer audit --locked --no-dev --abandoned=report`
- Frontend: `docker exec encg_frontend npm audit --audit-level=high`
