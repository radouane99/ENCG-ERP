import { describe, expect, it, vi, beforeEach } from 'vitest'
import { runAsyncExportJob } from './exportJobs'

vi.mock('sonner', () => ({
  toast: {
    loading: vi.fn(() => 'toast-1'),
    success: vi.fn(),
    error: vi.fn(),
    dismiss: vi.fn(),
  },
}))

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
  },
}))

import api from './api'
import { toast } from 'sonner'

describe('runAsyncExportJob', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.URL.createObjectURL = vi.fn(() => 'blob:mock-zip')
    window.URL.revokeObjectURL = vi.fn()
  })

  it('queues an async export, polls progress, and downloads the finished ZIP', async () => {
    const getMock = api.get as unknown as ReturnType<typeof vi.fn>
    getMock
      .mockResolvedValueOnce({
        data: { data: { id: 'job-uuid-1', status: 'queued', progress: 0, total: 10, percent: 0 } },
      })
      .mockResolvedValueOnce({
        data: { data: { id: 'job-uuid-1', status: 'running', progress: 5, total: 10, percent: 50 } },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 'job-uuid-1',
            status: 'completed',
            progress: 10,
            total: 10,
            percent: 100,
            file_name: 'Exports_REL_NOTES.zip',
          },
        },
      })
      .mockResolvedValueOnce({
        data: new Blob(['PK\x03\x04'], { type: 'application/zip' }),
      })

    const result = await runAsyncExportJob({
      endpoint: '/admin/students/bulk-export-zip',
      params: { document_type: 'REL_NOTES', filiere_id: 2 },
      label: 'Test Export',
      pollIntervalMs: 1,
    })

    expect(result?.status).toBe('completed')
    expect(getMock).toHaveBeenNthCalledWith(1, '/admin/students/bulk-export-zip', {
      params: { async: 1, document_type: 'REL_NOTES', filiere_id: 2 },
    })
    expect(getMock).toHaveBeenNthCalledWith(2, '/export-jobs/job-uuid-1')
    expect(getMock).toHaveBeenNthCalledWith(4, '/export-jobs/job-uuid-1/download', expect.objectContaining({
      responseType: 'blob',
    }))
    expect(toast.success).toHaveBeenCalled()
  })

  it('surfaces backend failure message when export job fails', async () => {
    const getMock = api.get as unknown as ReturnType<typeof vi.fn>
    getMock
      .mockResolvedValueOnce({
        data: { data: { id: 'job-uuid-2', status: 'queued', progress: 0, total: 1, percent: 0 } },
      })
      .mockResolvedValueOnce({
        data: { data: { id: 'job-uuid-2', status: 'failed', progress: 0, total: 1, percent: 0, error: 'Aucun document.' } },
      })

    const result = await runAsyncExportJob({
      endpoint: '/admin/students/bulk-export-zip',
      label: 'Test Fail',
      pollIntervalMs: 1,
    })

    expect(result?.status).toBe('failed')
    expect(toast.error).toHaveBeenCalledWith('Aucun document.', { id: 'toast-1' })
  })
})
