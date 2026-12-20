---
name: webapp-testing
description: >-
  End-to-end live verification and Playwright browser testing playbook for ENCG ERP
  (API lifecycle checks, RBAC 403/redirect verification, PDF/Word/ZIP binary validation,
  and zero-error runtime inspection). Use when running deep live tests, verifying UI flows,
  or debugging production regressions.
---

# ENCG ERP Webapp Testing & Live E2E Playbook

## 1. Playwright Headless Execution on Windows
Playwright is installed in `frontend/node_modules/playwright`. When Playwright's bundled headless shell is not downloaded, launch the system browser cleanly:
```js
let browser;
try {
  browser = await chromium.launch({ headless: true, channel: 'chrome' });
} catch {
  browser = await chromium.launch({ headless: true, channel: 'msedge' });
}
```
- Prefer `waitUntil: 'domcontentloaded'` + explicit `waitForURL` / `waitForSelector` over `networkidle` (pages with real-time 5s–15s polling never stay network-idle).
- Always attach `page.on('pageerror', ...)` and `page.on('response', r => r.status() >= 500)` to guarantee **0 JS runtime errors** and **0 HTTP 500 responses**.

## 2. Role & Auth Matrix Verification
Test against `https://erp.irsale.fr` using `/api/v1/auth/login` (forwarding both `Authorization: Bearer` token and `Set-Cookie` headers):
- **Role Isolation**: Confirm `communication-clubs` receives `403` on `GET/POST /api/students` and `/api/admin/roles-permissions/data`, and redirects to `/dashboard` when visiting `/students` in the browser.
- **Student Isolation**: Confirm `student` receives `403` on `/api/clubs/communication/overview` and cannot self-approve activities via JSON `PATCH`.

## 3. Binary Export Verification
Never trust HTTP 200 alone for document exports — inspect magic bytes:
- **PDFs**: `buf.subarray(0, 5).toString() === '%PDF-'`
- **ZIP archives**: `buf[0] === 0x50 && buf[1] === 0x4b` (`PK`)
- **Word `.doc` (HTML)**: contains `<html`
- **CSV (Excel)**: UTF-8 BOM + expected header columns

## 4. Zero-Residue Cleanup
Every live test that creates a temporary record (activity, registration, club request) MUST delete that temporary record in a `finally` block (or via a cleanup script inside `encg_backend`) so production data remains spotless.
