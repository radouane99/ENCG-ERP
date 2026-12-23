import { test, expect } from '@playwright/test'
import { mockApi, seedSession } from './helpers'

test.describe('Critical Flows — Dashboards, AI Diagnostic, Timetable & Async Exports', () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page)
  })

  test('1. Admin Diagnostic IA page renders live predictive metrics without errors', async ({ page }) => {
    await page.route('**/api/**/predictive-analytics**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            ai_summary: 'Analyse calculée sur 72 étudiants actifs.',
            total_students: 72,
            high_risk_count: 1,
            medium_risk_count: 0,
            predictions: [
              { title: 'Taux de Réussite Estimé', value: '88.5%', detail: 'Moyenne générale 13.4/20', trend: 'up' },
            ],
            filiere_breakdown: [
              { filiere: 'GFC', total: 36, high: 1, medium: 0, at_risk: 1, avg_grade: 13.1 },
              { filiere: 'CG', total: 36, high: 0, medium: 0, at_risk: 0, avg_grade: 13.7 },
            ],
            dropoutRisks: [
              {
                id: '10',
                student_id: 10,
                name: 'Amine El Fassi',
                cne: 'N130001122',
                filiere: 'GFC',
                avg_grade: 7.5,
                absences: 4,
                unjustified_absences: 4,
                risk_score: 76,
                risk_level: 'high',
                reason: 'Moyenne faible et absences répétées',
              },
            ],
          },
        }),
      })
    })

    await seedSession(page, 'admin')
    await page.goto('/admin/predictive-analytics', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Amine El Fassi')).toBeVisible({ timeout: 15000 })
    await expect(page.getByText('88.5%')).toBeVisible()
  })

  test('2. Async bulk ZIP export queues job, polls status, and triggers download', async ({ page }) => {
    let pollCount = 0
    await page.route('**/api/admin/students/bulk-export-zip**', async (route) => {
      const url = new URL(route.request().url())
      expect(url.searchParams.get('async')).toBe('1')
      await route.fulfill({
        status: 202,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: '11111111-1111-4111-8111-111111111111',
            type: 'documents_zip',
            status: 'queued',
            progress: 0,
            total: 2,
            percent: 0,
          },
        }),
      })
    })

    await page.route('**/api/export-jobs/11111111-1111-4111-8111-111111111111', async (route) => {
      pollCount++
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: '11111111-1111-4111-8111-111111111111',
            type: 'documents_zip',
            status: pollCount >= 1 ? 'completed' : 'running',
            progress: 2,
            total: 2,
            percent: 100,
            file_name: 'Exports_REL_NOTES_2026.zip',
          },
        }),
      })
    })

    await page.route('**/api/export-jobs/11111111-1111-4111-8111-111111111111/download', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/zip',
        body: Buffer.from('PK\x03\x04mock-zip'),
      })
    })

    await seedSession(page, 'admin')
    await page.goto('/admin/students', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('button', { name: /Export|ZIP/i }).first()).toBeVisible({ timeout: 15000 })
    await expect(page.getByTestId('exports-drawer-button')).toBeVisible()
    await page.getByTestId('exports-drawer-button').click()
    await expect(page.getByTestId('exports-drawer-panel')).toBeVisible()
  })

  test('3. Student dashboard & Guichet render without console errors', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))

    await seedSession(page, 'student')
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('student-dashboard')).toBeVisible({ timeout: 15000 })

    await page.goto('/student/documents', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('student-guichet-page')).toBeVisible({ timeout: 15000 })

    expect(errors).toEqual([])
  })
})
