---
name: engineering-workflow
description: >-
  Disciplined spec-first engineering workflow for ENCG ERP (Plan -> Implement -> Lint ->
  Typecheck -> Test -> Build -> Deploy). Use for multi-file features, bug fixes, and
  CI remediation across Laravel (encg_backend) and React/Vite (encg_frontend).
---

# ENCG ERP Disciplined Engineering Workflow

## 1. Spec-First & Zero Mock Data Policy
- **Inspect before editing**: Read the actual controller, routes, types, and UI component before proposing changes.
- **No fake or hardcoded metrics**: Never hardcode counts (e.g. `~100 étudiants`) when PostgreSQL holds the real number. Compute real counts on the backend and pass them in the API response.
- **Real exception messages**: Throw `ValidationException::withMessages(...)` (422) or `DomainException` (422) for business rules — never generic `new \Exception(...)` that produces HTTP 500.

## 2. Docker-Only Execution Rules
All runtime commands execute inside Docker containers (never host PHP/Node):
- PHP syntax: `docker exec encg_backend php -l <file>`
- PHP style: `docker exec encg_backend php vendor/bin/pint <files>`
- Backend tests: `docker exec encg_backend php vendor/bin/pest <test_file>`
- Frontend lint: `docker exec encg_frontend npm run lint` (`oxlint --deny-warnings`)
- Frontend types: `docker exec encg_frontend npx tsc --noEmit`
- Frontend build: `docker exec encg_frontend npm run build` (updates `./frontend/dist` served live by `encg_nginx`)

## 3. Mandatory Pre-Delivery Gate
Before declaring any feature or fix complete:
1. `php -l` passes with 0 syntax errors on all edited PHP files.
2. `npm run lint` passes with **0 warnings, 0 errors**.
3. `npm run build` succeeds cleanly so production (`https://erp.irsale.fr`) immediately serves the updated bundle.
4. For PDF changes: verify `PdfDocumentRegistryTest` passes (1-page fit for timetables and official attestations).
