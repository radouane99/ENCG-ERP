import { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { FileText, Mail, Zap, CheckCircle, AlertTriangle, Loader2, Users, Shield, Calendar, Clock, MapPin, ChevronRight, BarChart3, Eye, Download, X, MessageCircle, Search, QrCode, Sparkles, ShieldCheck, Send, Layers, CheckCircle2, RefreshCw, LayoutGrid, ListFilter, Printer, BadgeCheck, Inbox, ExternalLink } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { cn } from '@shared/lib/utils';
import api from '@shared/lib/api'
import { examsApi } from '@shared/api/exams'
import { useAuthStore } from '@stores/authStore'
import { ADMIN_ROLES, userCanAccessRoles } from '@shared/lib/routeAccess'
import { runAsyncExportJob } from '@shared/lib/exportJobs';
import { downloadCalendarIcs } from '@shared/lib/documentAccess';
import ExamWorkflowPanel from '../components/ExamWorkflowPanel'
import ManualProctorAssignmentModal from '../components/ManualProctorAssignmentModal'

export default function AdminConvocationsPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const isAdmin = userCanAccessRoles(user?.roles, ADMIN_ROLES)
  useQueryClient();
  const [searchParams] = useSearchParams();
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(() => Number(searchParams.get('session_id')) > 0 ? Number(searchParams.get('session_id')) : null);
  const [activeTab, setActiveTab] = useState<'students' | 'surveillants' | 'overview' | 'equity'>('students');
  const [isManualAssignModalOpen, setIsManualAssignModalOpen] = useState(false);
  const [selectedFiliere, setSelectedFiliere] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'sent' | 'pending'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [selectedSeatings, setSelectedSeatings] = useState<Set<number>>(new Set());
  const [selectedSurveillants, setSelectedSurveillants] = useState<Set<number>>(new Set());
  const [previewState, setPreviewState] = useState<{
    url: string;
    studentName?: string;
} | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [searchStudent, setSearchStudent] = useState('');
  const [selectedStudentDetail, setSelectedStudentDetail] = useState<any | null>(null);

  // Alerte Flash Salle Modal State
  // Alerte Flash Salle Modal State
const [flashAlertModalOpen, setFlashAlertModalOpen] = useState(false);
  const [flashRoomName, setFlashRoomName] = useState('Amphithéâtre B');
  const [flashMessage, setFlashMessage] = useState('');
  const [isSendingFlash, setIsSendingFlash] = useState(false);

  // Horizon Async Email Batch State
  const [activeBatchId, setActiveBatchId] = useState<string | undefined>(undefined);
  const [showFailedRecipients, setShowFailedRecipients] = useState(false);

  const handleSendFlashAlert = async () => {
    if (!flashMessage.trim()) {
      notify('Veuillez saisir le message d\'urgence.', 'error')
      return
    }
    setIsSendingFlash(true)
    try {
      const res = await api.post('/convocations/room-flash-alert', {
        room_name: flashRoomName,
        message: flashMessage,
      })
      notify(res.data.message || 'Alerte Flash transmise avec succès !')
      setFlashAlertModalOpen(false)
      setFlashMessage('')
    } catch {
      notify('Erreur lors de la transmission de l\'alerte.', 'error')
    } finally {
      setIsSendingFlash(false)
    }
  }

  const requireSessionId = () => {
    if (!selectedSessionId) throw new Error('Sélectionnez une session avant cette action.')
    return selectedSessionId
  }

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    if (type === 'success') {
      toast.success(msg)
    } else {
      toast.error(msg)
    }
  }

  // Fetch all exam sessions
  // Fetch all exam sessions
const { data: sessions, isLoading: isLoadingSessions } = useQuery({
    queryKey: ['exam-sessions'],
    queryFn: () => api.get('/exam-sessions').then((r) => r.data.data),
});

  useEffect(() => {
    if (sessions && sessions.length > 0 && !selectedSessionId) {
      setSelectedSessionId(sessions[0].id)
    }
  }, [sessions, selectedSessionId])

  // Fetch session stats
  // Fetch session stats
const { data: sessionStats, refetch: refetchStats } = useQuery({
    queryKey: ['convocation-stats', selectedSessionId],
    queryFn: () => examsApi.getConvocationSessionStats(selectedSessionId!),
    enabled: !!selectedSessionId,
});

  // Fetch convocations list
  // Fetch convocations list
const { data: convocationList, isLoading: isLoadingList, refetch: refetchList } = useQuery({
    queryKey: ['convocation-list', selectedSessionId, selectedFiliere],
    queryFn: () => examsApi.getConvocationSessionList(selectedSessionId!, selectedFiliere === 'all' ? undefined : selectedFiliere),
    enabled: !!selectedSessionId,
});

  // Fetch exams for selected session
  // Fetch exams for selected session
const { data: exams, isLoading: isLoadingExams } = useQuery({
    queryKey: ['session-exams', selectedSessionId],
    queryFn: () => api.get('/exams').then((r) => (r.data.data || []).filter((e: any) => e.exam_session_id === selectedSessionId)),
    enabled: !!selectedSessionId,
});

  // Fetch Proctor Equity report (Feature 7)
  const { data: equityResponse, isLoading: isLoadingEquity } = useQuery({
    queryKey: ['proctor-equity', selectedSessionId],
    queryFn: () => examsApi.getProctorEquity(selectedSessionId!),
    enabled: !!selectedSessionId && activeTab === 'equity',
  });
  const equityRows: any[] = equityResponse?.data || [];
  const equitySummary = equityResponse?.summary || { total_proctors: 0, total_hours: 0, average_hours: 0, overloaded_count: 0, confirmation_rate: 0 };

  const handleExportEquityCsv = () => {
    if (equityRows.length === 0) return;
    const header = ['Enseignant', 'Email', 'Département', 'Statut', 'Nb Épreuves', 'Total Heures', 'Confirmées', 'PV Signés', 'Équilibre'];
    const lines = equityRows.map((r: any) => [
      `"${String(r.name || '').replace(/"/g, '""')}"`,
      r.email,
      `"${String(r.department || '').replace(/"/g, '""')}"`,
      r.contract_type,
      r.duties_count,
      r.total_hours,
      r.confirmed_count,
      r.signed_count,
      r.equity_status,
    ].join(';'));
    const csv = '\uFEFF' + [header.join(';'), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Equite_Surveillants_Session_${selectedSessionId}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // Generate all convocations for session
  const generateMutation = useMutation({
    mutationFn: () => examsApi.generateSessionConvocations(selectedSessionId!),
    onSuccess: (data) => {
      notify(data.message || `${data.generated_count || 0} convocations générées avec succès !`)
      refetchStats()
      refetchList()
    },
    onError: (err: any) => notify(err.response?.data?.message || 'Erreur lors de la génération.', 'error'),
  })

  const publishMutation = useMutation({
    mutationFn: () => {
      if (!selectedSessionId) throw new Error('Sélectionnez une session.')
      return api.post('/convocations/publish-session', { session_id: selectedSessionId })
    },
    onSuccess: (response) => { toast.success(response.data.message); refetchStats(); refetchList() },
    onError: (error: any) => toast.error(error?.response?.data?.message || error.message || 'Publication refusée.'),
  })

  const surveyMutation = useMutation({
    mutationFn: () => {
      if (!selectedSessionId) throw new Error('Sélectionnez une session.')
      return api.post(`/exam-sessions/${selectedSessionId}/send-availability-survey`)
    },
    onSuccess: (response: any) => {
      toast.success(response.data?.message || 'Sondage de disponibilités envoyé aux enseignants.')
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || error.message || 'Impossible d’envoyer le sondage de disponibilités.')
    },
  })

  // Send all convocations emails
  const sendMutation = useMutation({
    mutationFn: () => {
      const activeSessionId = requireSessionId()
      return examsApi.sendSessionEmails(activeSessionId)
    },
    onSuccess: (data: any) => {
      notify(data?.message || 'Emails envoyés avec succès !')
      refetchStats()
      refetchList()
    },
    onError: (err: any) => notify(err?.response?.data?.message || 'Erreur lors de l\'envoi.', 'error'),
  })

  // Auto-assign proctors
  const assignMutation = useMutation({
    mutationFn: () => {
      const activeSessionId = requireSessionId()
      return examsApi.autoAssignProctors(activeSessionId)
    },
    onSuccess: (data: any) => {
      notify(data?.message || 'Surveillants affectés automatiquement !')
      refetchStats()
      refetchList()
    },
    onError: (err: any) => notify(err?.response?.data?.message || 'Erreur lors de l\'affectation.', 'error'),
  })

  // Batch actions - Students
  const batchDownloadMutation = useMutation({
    mutationFn: (seatingIds: number[]) => {
      const activeSessionId = requireSessionId()
      return examsApi.batchDownloadPdf(activeSessionId, seatingIds)
    },
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `convocations_lot_${Date.now()}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      notify('PDF téléchargé avec succès !')
    },
    onError: () => notify('Erreur lors du téléchargement.', 'error'),
  })

  const batchEmailMutation = useMutation({
    mutationFn: (seatingIds: number[]) => {
      const activeSessionId = requireSessionId()
      return examsApi.sendBatchEmails(activeSessionId, seatingIds)
    },
    onSuccess: (data: any) => {
      if (data?.success === false) {
        notify(data?.message || 'Erreur lors de l\'envoi des emails.', 'error')
      } else {
        notify(data?.message || 'Convocations transmises et emails envoyés avec succès !')
        setSelectedSeatings(new Set())
        refetchList()
        refetchStats()
      }
    },
    onError: (err: any) => notify(err?.response?.data?.message || 'Erreur lors de l\'envoi des emails.', 'error'),
  })

  // Batch actions - Surveillants
  const batchDownloadSurveillantsMutation = useMutation({
    mutationFn: (survIds: number[]) => examsApi.batchDownloadSurveillantsPdf(selectedSessionId!, survIds),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `convocations_profs_${Date.now()}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      notify('PDF Surveillants téléchargé avec succès !')
    },
    onError: () => notify('Erreur lors du téléchargement.', 'error'),
  })

  const batchEmailSurveillantsMutation = useMutation({
    mutationFn: (survIds: number[]) => examsApi.sendBatchSurveillantsEmails(selectedSessionId!, survIds),
    onSuccess: () => {
      notify('Emails envoyés aux surveillants avec succès !')
      setSelectedSurveillants(new Set())
      refetchList()
      refetchStats()
    },
    onError: () => notify('Erreur lors de l\'envoi des emails.', 'error'),
  })

  const adminConfirmSurveillantMutation = useMutation({
    mutationFn: (survIds: number[]) => api.post('/convocations/surveillances/batch-confirm', { surveillance_ids: survIds }),
    onSuccess: (res: any) => {
      notify(res.data?.message || 'Présence validée avec succès !')
      refetchList()
      refetchStats()
    },
    onError: (err: any) => notify(err?.response?.data?.message || 'Erreur lors de la validation.', 'error'),
  })

  // Horizon Async Batch Email Status Polling
  const { data: emailBatch, refetch: refetchEmailBatch } = useQuery({
    queryKey: ['convocation-email-batch', selectedSessionId, activeBatchId],
    queryFn: () => examsApi.getEmailBatchStatus(selectedSessionId!, activeBatchId),
    enabled: !!selectedSessionId,
    refetchInterval: (query) => {
      const status = (query.state.data as any)?.status
      return status === 'queued' || status === 'processing' ? 2500 : false
    },
  })

  const queueBatchMutation = useMutation({
    mutationFn: (params: { targetType: 'students' | 'surveillants'; ids?: number[] }) => {
      const activeSessionId = requireSessionId()
      return examsApi.queueBatchEmails(activeSessionId, params.targetType, params.ids || [])
    },
    onSuccess: (res: any) => {
      const newId = res?.data?.batch_id
      if (newId) setActiveBatchId(newId)
      notify(res?.message || 'Diffusion mise en file d’attente Horizon.')
      void refetchEmailBatch()
    },
    onError: (err: any) => notify(err?.response?.data?.message || 'Impossible de lancer la diffusion asynchrone.', 'error'),
  })

  const retryFailedBatchMutation = useMutation({
    mutationFn: (batchId: string) => {
      const activeSessionId = requireSessionId()
      return examsApi.retryFailedEmails(activeSessionId, batchId)
    },
    onSuccess: (res: any) => {
      const newId = res?.data?.batch_id
      if (newId) setActiveBatchId(newId)
      setShowFailedRecipients(false)
      notify(res?.message || 'Relance des échecs mise en file d’attente.')
      void refetchEmailBatch()
    },
    onError: (err: any) => notify(err?.response?.data?.message || 'Impossible de relancer les échecs.', 'error'),
  })

  const stats = sessionStats
  const students: any[] = useMemo(() => (convocationList?.students || []), [convocationList])
  const surveillants: any[] = useMemo(() => (convocationList?.surveillants || []), [convocationList])

  const closePreview = useCallback(() => {
    setPreviewState((prev) => {
      if (prev?.url) window.URL.revokeObjectURL(prev.url)
      return null
    })
    setPreviewLoading(false)
  }, [])

  useEffect(() => {
    if (!previewState && !previewLoading) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePreview()
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [previewState, previewLoading, closePreview])

  const handlePreviewStudentPdf = async (seatingId: number, studentName?: string) => {
    try {
      setPreviewLoading(true)
      setPreviewState((prev) => {
        if (prev?.url) window.URL.revokeObjectURL(prev.url)
        return null
      })

      const blob = await examsApi.previewConvocationPdf(seatingId)
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
      setPreviewState({
        url,
        studentName: studentName || selectedStudentDetail?.student_name,
      })
    } catch {
      notify('Erreur lors de la prévisualisation.', 'error')
    } finally {
      setPreviewLoading(false)
    }
  }

  const handleDownloadStudentPdf = async (seatingId: number, studentName?: string) => {
    try {
      const blob = await examsApi.downloadConvocationPdf(seatingId)
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url
      const safeName = (studentName || 'etudiant').replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_\-à-ÿ]/gi, '')
      a.download = `Convocation_${safeName}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch {
      notify('Erreur lors du téléchargement.', 'error')
    }
  }

  const handlePreviewSurveillantPdf = async (surveillanceId: number, profName?: string) => {
    try {
      setPreviewLoading(true)
      setPreviewState((prev) => {
        if (prev?.url) window.URL.revokeObjectURL(prev.url)
        return null
      })

      const blob = await examsApi.previewSurveillantConvocationPdf(surveillanceId)
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
      setPreviewState({
        url,
        studentName: profName ? `Pr. ${profName}` : 'Professeur ENCG',
      })
    } catch {
      notify('Erreur lors de la prévisualisation.', 'error')
    } finally {
      setPreviewLoading(false)
    }
  }

  const handleDownloadSurveillantPdf = async (surveillanceId: number, profName?: string) => {
    try {
      const blob = await examsApi.downloadSurveillantConvocationPdf(surveillanceId)
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url
      const safeName = (profName || 'professeur').replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_\-à-ÿ]/gi, '')
      a.download = `Convocation_Surveillance_${safeName}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch {
      notify('Erreur lors du téléchargement.', 'error')
    }
  }

  const handleExportZip = async () => {
    if (!selectedSessionId) {
      notify('Sélectionnez une session d\'examens avant d\'exporter le ZIP.', 'error')
      return
    }
    await runAsyncExportJob({
      endpoint: '/convocations/export-zip',
      params: { session_id: selectedSessionId },
      label: `Archive ZIP Convocations (Session #${selectedSessionId})`,
      fallbackFilename: `Convocations_ENCG_Session_${selectedSessionId}.zip`,
    })
  }

  const filieres = useMemo(() => {
    return [...new Set(students.map((s: any) => s.filiere))].filter(Boolean)
  }, [students])

  const groupedStudents = useMemo(() => {
    return Object.values(
      students.reduce((acc, curr) => {
        const key = curr.student_id ? `std_${curr.student_id}` : curr.cne || curr.student_name
        if (!acc[key]) {
          acc[key] = {
            id: curr.id,
            student_id: curr.student_id || curr.id,
            student_name: curr.student_name,
            cne: curr.cne,
            cin: curr.cin || curr.student_cin,
            filiere: curr.filiere || '—',
            group_name: curr.group_name || '—',
            all_seating_ids: [],
            exams: [],
            sent_at: curr.sent_at,
            all_sent: true,
            any_sent: false,
            has_qr: true,
          }
        }
        acc[key].all_seating_ids.push(curr.id)
        acc[key].exams.push(curr)
        if (curr.sent_at) {
          acc[key].any_sent = true
          if (!acc[key].sent_at) acc[key].sent_at = curr.sent_at
        } else {
          acc[key].all_sent = false
        }
        if (!curr.qr_token) {
          acc[key].has_qr = false
        }
        return acc
      }, {} as Record<string, any>)
    )
  }, [students])

  const groupedSurveillants = useMemo(() => {
    return Object.values(
      surveillants.reduce((acc, curr) => {
        const key = String(curr.professor_id || curr.professor_name)
        if (!acc[key]) {
          acc[key] = {
            id: curr.id,
            professor_id: curr.professor_id,
            all_ids: [],
            professor_name: curr.professor_name,
            professor_email: curr.professor_email,
            cin: curr.cin,
            role: curr.role,
            seances_count: 0,
            confirmed_count: 0,
            exams: [],
            sent_at: curr.sent_at,
            confirmed_at: curr.confirmed_at,
          }
        }
        acc[key].all_ids.push(curr.id)
        acc[key].seances_count += 1
        acc[key].exams.push({
          id: curr.id,
          exam_name: curr.exam_name,
          room_name: curr.room_name,
          exam_date: curr.exam_date,
          start_time: curr.start_time,
          role: curr.role,
        })
        if (curr.sent_at) acc[key].sent_at = curr.sent_at
        if (curr.confirmed_at) {
          acc[key].confirmed_at = curr.confirmed_at
          acc[key].confirmed_count = (acc[key].confirmed_count || 0) + 1
        }
        return acc
      }, {} as Record<string, any>)
    )
  }, [surveillants])

  const totalStudentsCount = stats?.students?.total ?? groupedStudents.length ?? 0
  const generatedStudentsCount = stats?.students?.generated ?? (groupedStudents.some((s: any) => s.has_qr) ? groupedStudents.length : totalStudentsCount)
  const sentStudentsCount = stats?.students?.sent ?? groupedStudents.filter((s: any) => s.any_sent).length ?? 0
  const totalSurveillantsCount = stats?.surveillants?.total ?? groupedSurveillants.length ?? 0

  const filteredStudents = useMemo(() => {
    return groupedStudents.filter((s: any) => {
      const matchSearch =
        s.student_name?.toLowerCase().includes(searchStudent.toLowerCase()) ||
        s.cne?.toLowerCase().includes(searchStudent.toLowerCase()) ||
        s.cin?.toLowerCase().includes(searchStudent.toLowerCase()) ||
        s.filiere?.toLowerCase().includes(searchStudent.toLowerCase()) ||
        s.exams?.some((e: any) => e.exam_name?.toLowerCase().includes(searchStudent.toLowerCase()))

      const matchFiliere = selectedFiliere === 'all' || s.filiere === selectedFiliere

      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'sent' && (s.all_sent || s.any_sent)) ||
        (statusFilter === 'pending' && !s.all_sent)

      return matchSearch && matchFiliere && matchStatus
    })
  }, [groupedStudents, searchStudent, selectedFiliere, statusFilter])

  const isStudentSelected = (student: any) => {
    return student.all_seating_ids.length > 0 && student.all_seating_ids.every((id: number) => selectedSeatings.has(id))
  }

  const handleSelectStudent = (student: any) => {
    const newSet = new Set(selectedSeatings)
    if (isStudentSelected(student)) {
      student.all_seating_ids.forEach((id: number) => newSet.delete(id))
    } else {
      student.all_seating_ids.forEach((id: number) => newSet.add(id))
    }
    setSelectedSeatings(newSet)
  }

  const handleSelectAllStudents = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      const allIds = filteredStudents.flatMap((s: any) => s.all_seating_ids)
      setSelectedSeatings(new Set(allIds))
    } else {
      setSelectedSeatings(new Set())
    }
  }

  const handleSelectOneSurveillant = (id: number) => {
    const newSet = new Set(selectedSurveillants)
    if (newSet.has(id)) newSet.delete(id)
    else newSet.add(id)
    setSelectedSurveillants(newSet)
  }

  const handleSelectAllSurveillants = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedSurveillants(new Set(groupedSurveillants.map((s: any) => s.id)))
    } else {
      setSelectedSurveillants(new Set())
    }
  }

  const activeSessionObj = sessions?.find((s: any) => s.id === selectedSessionId)

  return (
    <div className="min-h-screen font-sans text-foreground pb-20">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <ExamWorkflowPanel sessionId={selectedSessionId} />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Diffusez les convocations sur le portail après validation du placement. L’envoi des emails reste une action distincte.</p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!selectedSessionId || surveyMutation.isPending}
              onClick={() => surveyMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted hover:bg-slate-200 dark:hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-foreground disabled:opacity-50 cursor-pointer"
            >
              {surveyMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Users className="w-3.5 h-3.5 text-primary" />}
              <span>Sondage Disponibilités Profs</span>
            </button>
            <button
              type="button"
              onClick={() => void downloadCalendarIcs('/exams/timetable-ics', 'Examens_ENCG.ics')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted hover:bg-slate-200 dark:hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-foreground cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-amber-600" />
              <span>Agenda Examens (.ics)</span>
            </button>
            {selectedSessionId && (
              <Link
                to={`/admin/exams/sessions/${selectedSessionId}/live`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3.5 py-2 text-xs font-semibold"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Suivi Live</span>
              </Link>
            )}
            {isAdmin && (
              <Link
                to="/admin/exams/settings"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted hover:bg-slate-200 dark:hover:bg-slate-700 text-foreground px-3.5 py-2 text-xs font-semibold"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#C88A1B]" />
                <span>Paramètres Examens</span>
              </Link>
            )}
            <button
              type="button"
              disabled={!selectedSessionId || queueBatchMutation.isPending}
              onClick={() => {
                const targetType = activeTab === 'surveillants' ? 'surveillants' : 'students'
                const ids = targetType === 'surveillants' ? Array.from(selectedSurveillants) : Array.from(selectedSeatings)
                queueBatchMutation.mutate({ targetType, ids })
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-200 px-3.5 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {queueBatchMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Diffuser via File (Horizon)</span>
            </button>
            <button type="button" disabled={!selectedSessionId || publishMutation.isPending} onClick={() => publishMutation.mutate()} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50 cursor-pointer">{publishMutation.isPending ? 'Publication…' : 'Publier sur le portail'}</button>
          </div>
        </div>

        {emailBatch && (
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3" role="status">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                {(emailBatch.status === 'queued' || emailBatch.status === 'processing') && (
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                )}
                {emailBatch.status === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                {(emailBatch.status === 'completed_with_errors' || emailBatch.status === 'failed') && (
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                )}
                <span>
                  Diffusion Horizon ({emailBatch.target_type === 'surveillants' ? 'Surveillants' : 'Étudiants'}) :{' '}
                  <strong className="font-mono">{emailBatch.sent ?? 0}/{emailBatch.total ?? 0}</strong> envoyé(s)
                  {(emailBatch.failed ?? 0) > 0 ? ` · ${emailBatch.failed} échec(s)` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {(emailBatch.failed ?? 0) > 0 && Array.isArray(emailBatch.failed_items) && emailBatch.failed_items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowFailedRecipients((v) => !v)}
                    className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted cursor-pointer"
                  >
                    {showFailedRecipients ? 'Masquer détails' : 'Voir les échecs'}
                  </button>
                )}
                {(emailBatch.failed ?? 0) > 0 && emailBatch.status !== 'queued' && emailBatch.status !== 'processing' && (
                  <button
                    type="button"
                    disabled={retryFailedBatchMutation.isPending}
                    onClick={() => retryFailedBatchMutation.mutate(emailBatch.batch_id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    {retryFailedBatchMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    <span>Relancer uniquement les {emailBatch.failed} échec(s)</span>
                  </button>
                )}
              </div>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  'h-full transition-all duration-300',
                  emailBatch.status === 'failed'
                    ? 'bg-red-500'
                    : (emailBatch.failed ?? 0) > 0
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                )}
                style={{
                  width: `${emailBatch.total > 0 ? Math.min(100, Math.round((((emailBatch.sent ?? 0) + (emailBatch.failed ?? 0)) / emailBatch.total) * 100)) : 0}%`,
                }}
              />
            </div>
            {showFailedRecipients && Array.isArray(emailBatch.failed_items) && emailBatch.failed_items.length > 0 && (
              <div className="max-h-36 overflow-y-auto rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 p-2.5 text-xs space-y-1">
                {emailBatch.failed_items.map((item: any, idx: number) => (
                  <div key={`${item.recipient_id}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/50 pb-1 last:border-0 last:pb-0">
                    <span className="font-semibold text-foreground">{item.name} ({item.email})</span>
                    <span className="text-amber-800 dark:text-amber-300 truncate max-w-md">{item.error}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        
        {/* 🌟 1. ROYAL NAVY & EMERALD EXECUTIVE HERO BANNER */}
        <div className="relative overflow-hidden text-white p-7 sm:p-9 border border-blue-900/50 erp-page-banner">
          {/* Luminous ambient background circles */}
          <div className="absolute top-1/2 left-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center text-amber-300 shadow-sm shrink-0">
                <Mail className="w-8 h-8 sm:w-10 sm:h-10 text-amber-400" />
              </div>
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-500/20 to-emerald-500/20 text-amber-300 px-3.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest border border-amber-400/30">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  Gouvernance Académique • Dépêches & Convocations ENCG Fès
                </div>
                <h1 className="text-white erp-page-title">
                  Gestion des Convocations d'Examens
                </h1>
                <p className="text-blue-100/80 text-xs sm:text-sm font-medium max-w-2xl">
                  Génération des convocations certifiées A4 avec QR Code d'émargement, affectation intelligente des surveillants et diffusion multi-canal Resend.
                </p>
              </div>
            </div>

            {/* Quick Action Badges */}
            <div className="flex items-center gap-2.5 flex-wrap w-full xl:w-auto">
              <button
                onClick={async () => {
                  const sessionId = selectedSessionId || sessions?.[0]?.id
                  if (!sessionId) {
                    toast.error('Sélectionnez une session d’examens.')
                    return
                  }
                  try {
                    const res = await examsApi.sendCampusSms(sessionId)
                    toast.success(res.message || `${res.sent ?? 0} SMS convocation journalisés.`)
                  } catch (err: any) {
                    toast.error(err.response?.data?.message || 'Échec de l’envoi SMS.')
                  }
                }}
                className="px-4 py-3 bg-white/10 hover:bg-white/15 text-white border border-white/20 rounded-2xl font-bold text-xs uppercase tracking-wider shadow-md flex items-center gap-2 transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
              >
                <MessageCircle className="w-4 h-4 text-emerald-400" />
                <span>Diffuser SMS</span>
              </button>

              <button
                onClick={() => setFlashAlertModalOpen(true)}
                className="px-4 py-3 bg-amber-500/90 hover:bg-amber-500 text-white rounded-2xl font-bold text-xs uppercase tracking-wider shadow-md flex items-center gap-2 transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
              >
                <Zap className="w-4 h-4 fill-white" />
                <span>Alerte Flash Salle</span>
              </button>

              <button
                onClick={() => navigate('/admin/exams/scan')}
                className="px-4 py-3 bg-primary hover:bg-primary text-primary-foreground rounded-2xl font-bold text-xs uppercase tracking-wider shadow-md flex items-center gap-2 transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
              >
                <QrCode className="w-4 h-4 text-amber-300" />
                <span>Scanner QR Direct</span>
              </button>
            </div>
          </div>
        </div>

        {/* 🧭 2. CENTRE DE CONTRÔLE DE SESSION & STATUTS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left 8 cols: Session Switcher Cards */}
          <div className="lg:col-span-8 bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-sm flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary/5 dark:bg-blue-950 text-[#0f2863] dark:text-blue-400 flex items-center justify-center font-bold">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-foreground dark:text-white uppercase tracking-wider">Session Académique Active</h2>
                  <p className="text-xs text-muted-foreground font-medium">Sélectionnez la période d'épreuves à administrer</p>
                </div>
              </div>

              <button
                onClick={() => {
                  refetchStats()
                  refetchList()
                }}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-muted dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                title="Rafraîchir"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {isLoadingSessions ? (
              <div className="flex items-center justify-center py-6 text-slate-400 text-xs">
                <Loader2 className="w-4 h-4 animate-spin text-[#0f2863] mr-2" /> Chargement des sessions...
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {sessions?.map((session: any) => {
                  const isSelected = selectedSessionId === session.id
                  return (
                    <button
                      key={session.id}
                      onClick={() => setSelectedSessionId(session.id)}
                      className={cn(
                        'p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between',
                        isSelected
                          ? 'border-[#0f2863] bg-blue-50/50 dark:bg-blue-950/40 shadow-sm ring-2 ring-blue-500/20'
                          : "border-border hover:border-slate-300 bg-card"
                      )}
                    >
                      <div className="flex items-start justify-between gap-1 mb-2">
                        <div>
                          <p className={cn("font-bold text-xs truncate max-w-[130px]", isSelected ? 'text-[#0f2863] dark:text-blue-400' : "text-foreground")}>
                            {session.name}
                          </p>
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-muted dark:bg-card text-muted-foreground dark:text-foreground">
                            {session.type || 'Normale'}
                          </span>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[#0f2863] dark:text-blue-400 shrink-0" />}
                      </div>
                      {session.start_date && (
                        <p className="text-[10px] text-muted-foreground font-semibold flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          {new Date(session.start_date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                        </p>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Right 4 cols: Session Highlights */}
          <div className="lg:col-span-4 rounded-2xl bg-gradient-to-br from-[#0f2863] to-[#1e40af] text-white p-6 shadow-sm flex flex-col justify-between relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none" />
            <div className="relative z-10 space-y-3">
              <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Statut Session Déclarée</span>
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">
                  {activeSessionObj?.name || 'Session Normale Automne'}
                </h3>
                <p className="text-blue-100 text-xs font-medium mt-1">
                  Tous les examens de cette session sont rattachés aux cohortes et surveillants de l'ENCG Fès.
                </p>
              </div>
            </div>

            <div className="relative z-10 pt-4 mt-4 border-t border-white/15 flex items-center justify-between text-xs">
              <span className="text-blue-200 font-bold">Cohorte active :</span>
              <span className="font-bold text-amber-300 bg-white/10 px-2.5 py-1 rounded-lg">
                {totalStudentsCount} Étudiants convoqués
              </span>
            </div>
          </div>
        </div>

        {/* 📊 3. CENTRE INTÉGRÉ DE DISPATCHING & MÉTRIQUES CLÉS */}
        {selectedSessionId && (
          <div className="bg-card rounded-2xl border border-slate-200/90 dark:border-border p-6 md:p-8 shadow-sm space-y-6">
            {/* Top Stat Counters Ribbon */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-6 border-b border-border">
              {[
                {
                  label: 'Étudiants Inscrits',
                  value: totalStudentsCount,
                  badge: 'Cohorte Active',
                  sub: `${totalStudentsCount} étudiants convoqués`,
                  icon: Users,
                  color: 'text-[#0f2863] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/60',
                },
                {
                  label: 'Convocations Officielles A4',
                  value: generatedStudentsCount,
                  badge: '100% Prêtes',
                  sub: '1 convocation par étudiant',
                  icon: FileText,
                  color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/60',
                },
                {
                  label: 'Emails Diffusés',
                  value: sentStudentsCount,
                  badge: sentStudentsCount > 0 ? `${sentStudentsCount} Délivré(s)` : 'Prêt pour diffusion',
                  sub: sentStudentsCount > 0
                    ? `${sentStudentsCount} sur ${totalStudentsCount} notifiés`
                    : `Notification des ${totalStudentsCount} étudiants`,
                  icon: Mail,
                  color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/60',
                },
                {
                  label: 'Surveillants Affectés',
                  value: totalSurveillantsCount,
                  badge: stats?.surveillants?.confirmed ? `${stats.surveillants.confirmed} Confirmé(s)` : 'Professeurs',
                  sub: stats?.surveillants?.confirmed ? `${stats.surveillants.confirmed} confirmation(s) reçue(s)` : "Assignés aux salles d'examen",
                  icon: Shield,
                  color: 'text-amber-600 dark:text-amber-400 bg-amber-50/80 dark:bg-amber-950/60',
                },
              ].map(({ label, value, badge, sub, icon: Icon, color }) => (
                <div key={label} className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-border flex flex-col justify-between space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{label}</span>
                    <div className={cn('w-7 h-7 rounded-xl flex items-center justify-center', color)}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-bold text-foreground dark:text-white tracking-tight">{value}</span>
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      {badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground font-medium">{sub}</p>
                </div>
              ))}
            </div>

            {/* Pipeline Workflow Action Stepper */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#0f2863] text-amber-300 flex items-center justify-center font-bold text-xs shadow-md">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground dark:text-white uppercase tracking-wider">
                      Workflow de Dispatching & Sécurisation Numérique
                    </h3>
                    <p className="text-xs text-muted-foreground">Exécutez le processus d'administration académique en 3 étapes guidées</p>
                  </div>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-[#0f2863] dark:text-blue-400 bg-primary/5 dark:bg-blue-950/60 px-3 py-1 rounded-full border border-primary/20 dark:border-primary">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-500" /> Processus Officiel ENCG
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Step 1 */}
                <div className="p-5 rounded-2xl border-2 border-border bg-card hover:border-primary/20 dark:hover:border-primary transition-all flex flex-col justify-between space-y-4 shadow-sm group">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-primary dark:text-blue-400 bg-primary/5 dark:bg-blue-950 px-2.5 py-0.5 rounded-full">
                        Étape 1 • Certification
                      </span>
                      <FileText className="w-4 h-4 text-slate-400 group-hover:text-primary transition-colors" />
                    </div>
                    <h4 className="font-bold text-sm text-foreground dark:text-white">Générer les Convocations</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Assignation automatique des tables d'amphi et génération des QR Codes anti-fraude.
                    </p>
                  </div>
                  <button
                    onClick={() => generateMutation.mutate()}
                    disabled={generateMutation.isPending}
                    className="w-full bg-[#0f2863] hover:bg-[#153a8a] text-white py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-md shadow-blue-950/20 cursor-pointer disabled:opacity-60 hover:scale-[1.01] active:scale-[0.99]"
                  >
                    {generateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4 text-amber-300" />}
                    <span>Générer Convocations ({totalStudentsCount})</span>
                  </button>
                </div>

                {/* Step 2 */}
                <div className="p-5 rounded-2xl border-2 border-border bg-card hover:border-amber-200 dark:hover:border-amber-800 transition-all flex flex-col justify-between space-y-4 shadow-sm group">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950 px-2.5 py-0.5 rounded-full">
                        Étape 2 • Affectation Surveillants
                      </span>
                      <Shield className="w-4 h-4 text-slate-400 group-hover:text-amber-600 transition-colors" />
                    </div>
                    <h4 className="font-bold text-sm text-foreground dark:text-white">Affecter les Surveillants</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Répartition équitable optimisée par IA ou sur-mesure manuelle (permanents, vacataires, doctorants).
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => assignMutation.mutate()}
                      disabled={assignMutation.isPending}
                      className="w-full bg-amber-500 hover:bg-amber-600 text-white py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-md shadow-amber-500/20 cursor-pointer disabled:opacity-60 hover:scale-[1.01] active:scale-[0.99]"
                    >
                      {assignMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 fill-white" />}
                      <span>Auto-Affecter par IA</span>
                    </button>
                    <button
                      onClick={() => setIsManualAssignModalOpen(true)}
                      type="button"
                      className="w-full bg-card border-2 border-amber-300 dark:border-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-800 dark:text-amber-300 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs hover:scale-[1.01] active:scale-[0.99]"
                    >
                      <span>Affectation Sur-Mesure ✍️</span>
                    </button>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="p-5 rounded-2xl border-2 border-border bg-card hover:border-emerald-200 dark:hover:border-emerald-800 transition-all flex flex-col justify-between space-y-4 shadow-sm group">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-0.5 rounded-full">
                        Étape 3 • Diffusion
                      </span>
                      <Mail className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-colors" />
                    </div>
                    <h4 className="font-bold text-sm text-foreground dark:text-white">Diffuser par Email Resend</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Transmission sécurisée des convocations A4 en pièce jointe PDF à toute la promotion.
                    </p>
                  </div>
                  <button
                    onClick={() => sendMutation.mutate()}
                    disabled={sendMutation.isPending}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 cursor-pointer disabled:opacity-60 hover:scale-[1.01] active:scale-[0.99]"
                  >
                    {sendMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>Diffuser Tous les Emails</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 📑 5. DATA HUB: TABS, FILTERS & MAIN TABLE / CARDS */}
        {selectedSessionId && (
          <div className="bg-card rounded-2xl border border-slate-200/80 dark:border-border shadow-sm overflow-hidden space-y-0">
            {/* Tab Header Toolbar */}
            <div className="p-5 border-b border-border flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 bg-slate-50/50 dark:bg-slate-900/80">
              <div className="flex items-center gap-2 p-1.5 bg-slate-200/60 dark:bg-card rounded-2xl shrink-0">
                {[
                  { key: 'students', label: 'Étudiants & Salles', icon: Users, count: groupedStudents.length },
                  { key: 'surveillants', label: 'Surveillants Affectés', icon: Shield, count: groupedSurveillants.length },
                  { key: 'overview', label: 'Planning des Examens', icon: BarChart3, count: exams?.length || 0 },
                  { key: 'equity', label: 'Équité Surveillants', icon: BadgeCheck, count: equitySummary.total_proctors || groupedSurveillants.length },
                ].map(({ key, label, icon: Icon, count }) => {
                  const isActive = activeTab === key
                  return (
                    <button
                      key={key}
                      onClick={() => setActiveTab(key as any)}
                      className={cn(
                        "px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer",
                        isActive
                          ? 'bg-[#0f2863] text-white shadow-md'
                          : "text-muted-foreground hover:text-foreground dark:hover:text-white"
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-bold",
                          isActive ? 'bg-white/20 text-white' : "bg-slate-300/80 dark:bg-slate-700 text-slate-700 dark:text-foreground"
                        )}
                      >
                        {count}
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* Filters & Mode Switcher */}
              <div className="flex items-center gap-3 flex-wrap">
                {activeTab === 'students' && (
                  <>
                    {/* Filière filter */}
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedFiliere}
                        onChange={(e) => setSelectedFiliere(e.target.value)}
                        className="h-10 px-3.5 border border-border bg-card text-xs font-bold text-foreground outline-none rounded-[var(--control-radius)]"
                      >
                        <option value="all">Toutes les Filières</option>
                        {filieres.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Status Filter */}
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as any)}
                      className="h-10 px-3.5 border border-border bg-card text-xs font-bold text-foreground outline-none rounded-[var(--control-radius)]"
                    >
                      <option value="all">Tous les Statuts</option>
                      <option value="sent">Emails Envoyés</option>
                      <option value="pending">En Attente d'Envoi</option>
                    </select>

                    {/* View mode toggle */}
                    <div className="flex items-center p-1 bg-slate-200/60 dark:bg-card rounded-xl">
                      <button
                        onClick={() => setViewMode('table')}
                        className={cn('p-2 rounded-lg transition-all cursor-pointer', viewMode === 'table' ? "bg-card text-[#0f2863] dark:text-white shadow-sm" : "text-muted-foreground")}
                        title="Vue Tableau"
                      >
                        <ListFilter className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setViewMode('cards')}
                        className={cn('p-2 rounded-lg transition-all cursor-pointer', viewMode === 'cards' ? "bg-card text-[#0f2863] dark:text-white shadow-sm" : "text-muted-foreground")}
                        title="Vue Cartes"
                      >
                        <LayoutGrid className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}

                {activeTab === 'surveillants' && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsManualAssignModalOpen(true)}
                      type="button"
                      className="h-10 px-4 bg-card border-2 border-amber-400 dark:border-amber-600 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-xs cursor-pointer hover:scale-[1.01] active:scale-[0.99]"
                    >
                      <Shield className="w-3.5 h-3.5 text-amber-600" />
                      <span>Affectation Sur-Mesure ✍️</span>
                    </button>
                    <button
                      onClick={() => assignMutation.mutate()}
                      disabled={assignMutation.isPending}
                      type="button"
                      className="h-10 px-4 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-md shadow-amber-500/20 cursor-pointer disabled:opacity-60 hover:scale-[1.01] active:scale-[0.99]"
                    >
                      {assignMutation.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Zap className="w-3.5 h-3.5 fill-white" />
                      )}
                      <span>Auto-Affecter (IA)</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* TAB 1: STUDENTS */}
            {activeTab === 'students' && (
              <div>
                {isLoadingList ? (
                  <div className="flex justify-center py-20">
                    <Loader2 className="w-8 h-8 animate-spin text-[#0f2863]" />
                  </div>
                ) : filteredStudents.length === 0 ? (
                  <div className="text-center py-20 px-4">
                    <div className="w-16 h-16 rounded-2xl bg-primary/5 dark:bg-card text-primary mx-auto flex items-center justify-center mb-3">
                      <FileText className="w-8 h-8" />
                    </div>
                    <h3 className="text-base font-bold text-foreground dark:text-white">Aucun étudiant trouvé</h3>
                    <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1 mb-5">
                      Générez les convocations ou ajustez vos critères de recherche.
                    </p>
                    <button
                      onClick={() => generateMutation.mutate()}
                      className="px-5 py-2.5 bg-[#0f2863] text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-[#153a8a] transition-all cursor-pointer shadow-md"
                    >
                      Générer les Convocations
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Live Search bar */}
                    <div className="p-4 bg-slate-50/50 dark:bg-slate-900/40 border-b border-border flex items-center justify-between gap-4">
                      <div className="relative w-full max-w-md">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="text"
                          className="w-full pl-10 pr-4 py-2.5 bg-card border border-border text-xs font-bold placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-ring rounded-[var(--control-radius)]"
                          placeholder="Rechercher par Nom, CNE, CIN ou Filière..."
                          value={searchStudent}
                          onChange={(e) => setSearchStudent(e.target.value)}
                        />
                      </div>
                      <div className="text-xs font-bold text-muted-foreground">
                        {filteredStudents.length} étudiant{filteredStudents.length > 1 ? 's' : ''} convoqué{filteredStudents.length > 1 ? 's' : ''}
                      </div>
                    </div>

                    {/* Floating Selection Bar */}
                    {selectedSeatings.size > 0 && (
                      <div className="bg-[#0f2863] text-white p-4 px-6 flex flex-col sm:flex-row items-center justify-between gap-3 sticky top-0 z-20 shadow-sm animate-in slide-in-from-top-2 duration-200">
                        <span className="font-bold text-xs sm:text-sm flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-amber-300" />
                          {groupedStudents.filter((s: any) => s.all_seating_ids.some((id: number) => selectedSeatings.has(id))).length} étudiant(s) sélectionné(s) ({selectedSeatings.size} modules)
                        </span>
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            onClick={handleExportZip}
                            className="bg-white/10 hover:bg-white/20 border border-white/20 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-amber-300" /> Exporter ZIP
                          </button>
                          <button
                            onClick={() => batchDownloadMutation.mutate(Array.from(selectedSeatings))}
                            disabled={batchDownloadMutation.isPending}
                            className="bg-card text-[#0f2863] hover:bg-primary/5 px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            {batchDownloadMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                            Télécharger PDFs
                          </button>
                          <button
                            onClick={() => batchEmailMutation.mutate(Array.from(selectedSeatings))}
                            disabled={batchEmailMutation.isPending}
                            className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            {batchEmailMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                            Diffuser Emails
                          </button>
                        </div>
                      </div>
                    )}

                    {/* VIEW: TABLE */}
                    {viewMode === 'table' ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-gradient-to-r from-slate-50 to-slate-100/80 dark:from-slate-800/60 dark:to-slate-800/40 border-b border-border">
                              <th className="px-5 py-3.5 text-left w-10">
                                <input
                                  type="checkbox"
                                  checked={filteredStudents.length > 0 && filteredStudents.every((s: any) => isStudentSelected(s))}
                                  onChange={handleSelectAllStudents}
                                  className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-ring cursor-pointer"
                                />
                              </th>
                              <th className="px-5 py-3.5 text-left text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Étudiant & Identifiants</th>
                              <th className="px-5 py-3.5 text-left text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Filière / Affectation Amphi</th>
                              <th className="px-5 py-3.5 text-center text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Modules Assignés</th>
                              <th className="px-5 py-3.5 text-center text-[10px] font-bold text-muted-foreground uppercase tracking-wider">QR Token Sécurisé</th>
                              <th className="px-5 py-3.5 text-center text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Statut Resend</th>
                              <th className="px-5 py-3.5 text-right text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                            {filteredStudents.map((s: any, idx: number) => {
                              const isSelected = isStudentSelected(s)
                              const initials = (s.student_name || 'E').charAt(0).toUpperCase()
                              const avatarColors = [
                                'from-blue-600 to-blue-800', 'from-indigo-500 to-indigo-700',
                                'from-violet-500 to-violet-700', 'from-sky-600 to-sky-800',
                                'from-teal-500 to-teal-700', 'from-cyan-600 to-cyan-800',
                              ]
                              const avatarColor = avatarColors[idx % avatarColors.length]
                              return (
                                <tr
                                  key={s.student_id || s.cne}
                                  className={cn(
                                    'group transition-all duration-150',
                                    isSelected
                                      ? 'bg-blue-50/60 dark:bg-blue-950/25 border-l-2 border-l-blue-500'
                                      : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30 border-l-2 border-l-transparent'
                                  )}
                                >
                                  <td className="px-5 py-3.5">
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={() => handleSelectStudent(s)}
                                      className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-ring cursor-pointer"
                                    />
                                  </td>
                                  <td className="px-5 py-3.5">
                                    <div className="flex items-center gap-3">
                                      <div className={cn("w-9 h-9 rounded-xl bg-gradient-to-br text-white flex items-center justify-center text-xs font-bold shadow-sm shrink-0 ring-2 ring-white dark:ring-slate-800", avatarColor)}>
                                        {initials}
                                      </div>
                                      <div>
                                        <p className="font-bold text-[13px] text-foreground leading-tight">{s.student_name}</p>
                                        <div className="flex items-center gap-1.5 mt-0.5">
                                          <span className="font-mono text-[10px] font-bold text-muted-foreground bg-muted dark:bg-card px-1.5 py-0.5 rounded">
                                            {s.cne || '—'}
                                          </span>
                                          {s.cin && (
                                            <span className="font-mono text-[10px] font-bold text-primary dark:text-blue-400 bg-primary/5 dark:bg-blue-950 px-1.5 py-0.5 rounded border border-primary/20 dark:border-primary">
                                              {s.cin}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-5 py-3.5">
                                    <div className="space-y-1">
                                      <div>
                                        <span className="px-2 py-0.5 bg-primary/5 dark:bg-blue-950/60 text-primary dark:text-blue-300 rounded text-[10px] font-bold border border-primary/20 dark:border-primary inline-block">
                                          {s.filiere}
                                        </span>
                                        {s.group_name && (
                                          <span className="ml-1.5 text-[10px] text-slate-400 font-bold bg-muted dark:bg-card px-1.5 py-0.5 rounded">
                                            {s.group_name}
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                                        <MapPin className="w-3 h-3 text-indigo-400 shrink-0" />
                                        <span>{s.exams?.[0]?.room_name ? `${s.exams[0].room_name} · Place ${s.exams[0].seat_number ? `N° ${s.exams[0].seat_number}` : '—'}` : (s.room_name || '—')}</span>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-5 py-3.5 text-center">
                                    <button
                                      onClick={() => setSelectedStudentDetail(s)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-muted hover:bg-[#0f2863] hover:text-white dark:bg-card dark:hover:bg-secondary text-slate-700 dark:text-foreground rounded-lg text-[11px] font-bold transition-all cursor-pointer group/btn"
                                    >
                                      <span>{s.exams.length} modules</span>
                                      <ChevronRight className="w-3 h-3 opacity-60 group-hover/btn:opacity-100 group-hover/btn:translate-x-0.5 transition-transform" />
                                    </button>
                                  </td>
                                  <td className="px-5 py-3.5 text-center">
                                    {s.has_qr ? (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-full text-[10px] font-bold">
                                        <BadgeCheck className="w-3 h-3" />
                                        Certifié
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 rounded-full text-[10px] font-bold">
                                        <AlertTriangle className="w-3 h-3" />
                                        À générer
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-5 py-3.5 text-center">
                                    {s.all_sent ? (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-full text-[10px] font-bold">
                                        <CheckCircle className="w-3 h-3" />
                                        Envoyée
                                      </span>
                                    ) : s.any_sent ? (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 rounded-full text-[10px] font-bold">
                                        <Clock className="w-3 h-3" />
                                        Partielle
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-muted dark:bg-card text-slate-400 dark:text-slate-500 rounded-full text-[10px] font-bold">
                                        <Inbox className="w-3 h-3" />
                                        En attente
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-5 py-3.5 text-right">
                                    <div className="flex items-center justify-end gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                                      <button
                                        onClick={() => setSelectedStudentDetail(s)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-muted hover:bg-slate-200 dark:bg-card dark:hover:bg-slate-700 text-slate-700 dark:text-foreground rounded-lg text-[11px] font-bold transition-all cursor-pointer"
                                        title="Voir les détails"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                        Détails
                                      </button>
                                      <button
                                        onClick={() => handleDownloadStudentPdf(s.all_seating_ids[0], s.student_name)}
                                        className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-primary hover:bg-primary/5 dark:hover:bg-blue-950 rounded-lg transition-all cursor-pointer"
                                        title="Télécharger PDF"
                                      >
                                        <Download className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() => batchEmailMutation.mutate(s.all_seating_ids)}
                                        disabled={batchEmailMutation.isPending}
                                        className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950 rounded-lg transition-all cursor-pointer disabled:opacity-40"
                                        title="Envoyer email"
                                      >
                                        <Mail className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      /* VIEW: CARDS GRID */
                      <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredStudents.map((s: any) => (
                          <div
                            key={s.student_id || s.cne}
                            className="p-5 rounded-2xl border border-border bg-card shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-[#0f2863] text-white flex items-center justify-center text-sm font-bold shadow-md">
                                  {(s.student_name || 'E').charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <h4 className="font-bold text-sm text-foreground dark:text-white">{s.student_name}</h4>
                                  <p className="text-[11px] font-mono text-muted-foreground font-bold mt-0.5">
                                    CNE: {s.cne} {s.cin && `• CIN: ${s.cin}`}
                                  </p>
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/5 text-primary">
                                {s.filiere}
                              </span>
                            </div>

                            <div className="p-3 bg-muted/50 dark:bg-slate-800/60 rounded-2xl space-y-1.5 text-xs">
                              <div className="flex items-center justify-between text-muted-foreground">
                                <span className="flex items-center gap-1 font-medium">
                                  <MapPin className="w-3.5 h-3.5 text-primary" /> Salle assignée :
                                </span>
                                <span className="font-bold text-foreground dark:text-white">{s.exams?.[0]?.room_name || s.room_name || '—'}</span>
                              </div>
                              <div className="flex items-center justify-between text-muted-foreground">
                                <span>Table attribuée :</span>
                                <span className="font-mono font-bold text-[#0f2863] dark:text-blue-400">
                                  {s.exams?.[0]?.seat_number ? `N° ${s.exams[0].seat_number}` : '—'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-border">
                              <button
                                onClick={() => setSelectedStudentDetail(s)}
                                className="text-xs font-bold text-[#0f2863] dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                              >
                                <span>{s.exams.length} modules planifiés</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => handleDownloadStudentPdf(s.all_seating_ids[0])}
                                  className="p-1.5 text-muted-foreground hover:text-primary rounded-lg hover:bg-muted"
                                >
                                  <Download className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => batchEmailMutation.mutate(s.all_seating_ids)}
                                  className="p-1.5 text-muted-foreground hover:text-emerald-600 rounded-lg hover:bg-muted"
                                >
                                  <Mail className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* TAB 2: SURVEILLANTS */}
            {activeTab === 'surveillants' && (
              <div>
                {isLoadingList ? (
                  <div className="flex justify-center py-20">
                    <Loader2 className="w-8 h-8 animate-spin text-[#0f2863]" />
                  </div>
                ) : groupedSurveillants.length === 0 ? (
                  <div className="text-center py-20 px-4">
                    <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-card text-amber-500 mx-auto flex items-center justify-center mb-3">
                      <Shield className="w-8 h-8" />
                    </div>
                    <h3 className="text-base font-bold text-foreground dark:text-white">Aucun surveillant affecté</h3>
                    <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1 mb-5">
                      Affectez les créneaux automatiquement par IA ou personnalisez sur-mesure séance par séance (permanents, vacataires, doctorants).
                    </p>
                    <div className="flex items-center justify-center gap-3 flex-wrap">
                      <button
                        onClick={() => assignMutation.mutate()}
                        disabled={assignMutation.isPending}
                        className="px-5 py-2.5 bg-amber-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-amber-600 transition-all cursor-pointer shadow-md flex items-center gap-2"
                      >
                        {assignMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 fill-white" />}
                        <span>Auto-Affecter (IA)</span>
                      </button>
                      <button
                        onClick={() => setIsManualAssignModalOpen(true)}
                        type="button"
                        className="px-5 py-2.5 bg-card border-2 border-amber-400 dark:border-amber-600 text-amber-800 dark:text-amber-300 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-all cursor-pointer shadow-sm flex items-center gap-1.5"
                      >
                        <span>Affectation Sur-Mesure ✍️</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {selectedSurveillants.size > 0 && (
                      <div className="bg-amber-600 text-white p-4 px-6 flex items-center justify-between sticky top-0 z-20 shadow-sm">
                        <span className="font-bold text-xs sm:text-sm">
                          {selectedSurveillants.size} surveillant(s) sélectionné(s)
                        </span>
                        <div className="flex gap-2">
                          <button
                            onClick={() => batchDownloadSurveillantsMutation.mutate(Array.from(selectedSurveillants))}
                            disabled={batchDownloadSurveillantsMutation.isPending}
                            className="bg-card text-amber-700 hover:bg-amber-50 px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            <Download className="w-3.5 h-3.5" /> Télécharger PDFs
                          </button>
                          <button
                            onClick={() => {
                              const allIds = groupedSurveillants
                                .filter((s: any) => selectedSurveillants.has(s.id))
                                .flatMap((s: any) => s.all_ids)
                              batchEmailSurveillantsMutation.mutate(allIds)
                            }}
                            disabled={batchEmailSurveillantsMutation.isPending}
                            className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            <Mail className="w-3.5 h-3.5" /> Envoyer Emails
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-muted/50 dark:bg-slate-800/60 border-b border-border">
                          <tr>
                            <th className="px-5 py-4 text-left w-10">
                              <input
                                type="checkbox"
                                checked={groupedSurveillants.length > 0 && selectedSurveillants.size === groupedSurveillants.length}
                                onChange={handleSelectAllSurveillants}
                                className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                              />
                            </th>
                            <th className="px-5 py-4 text-left">Professeur & Rôle Académique</th>
                            <th className="px-5 py-4 text-center">Créneaux Assignés</th>
                            <th className="px-5 py-4 text-center">Notification Convocation</th>
                            <th className="px-5 py-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {groupedSurveillants.map((s: any) => (
                            <tr
                              key={s.id}
                              className={cn(
                                'hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors',
                                selectedSurveillants.has(s.id) ? 'bg-amber-50/40 dark:bg-amber-950/30' : ''
                              )}
                            >
                              <td className="px-5 py-4">
                                <input
                                  type="checkbox"
                                  checked={selectedSurveillants.has(s.id)}
                                  onChange={() => handleSelectOneSurveillant(s.id)}
                                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                                />
                              </td>
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center text-xs font-bold shadow-sm shrink-0">
                                    {(s.professor_name || 'P').charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <p className="font-bold text-foreground">{s.professor_name}</p>
                                    <p className="text-[11px] text-muted-foreground font-medium">{s.professor_email || "Corps Professoral ENCG"}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-4 text-center">
                                <span className="px-3 py-1 bg-muted dark:bg-card text-slate-700 dark:text-foreground rounded-full text-xs font-bold">
                                  {s.seances_count} {s.seances_count > 1 ? 'séances' : 'séance'}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-center">
                                {s.confirmed_at ? (
                                  <div className="inline-flex flex-col items-center">
                                    <span className="px-2.5 py-1 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 rounded-full text-[10px] font-bold flex items-center gap-1">
                                      <CheckCircle className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                      {s.confirmed_count && s.seances_count && s.confirmed_count < s.seances_count
                                        ? `Présence (${s.confirmed_count}/${s.seances_count})`
                                        : 'Présence Confirmée'}
                                    </span>
                                    <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                                      {new Date(s.confirmed_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} à {new Date(s.confirmed_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                  </div>
                                ) : s.sent_at ? (
                                  <span className="px-2.5 py-1 bg-primary/5 dark:bg-blue-950/60 text-primary dark:text-blue-300 border border-primary/20 dark:border-primary rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                                    <Mail className="w-3 h-3 text-primary" />
                                    Envoyée (En attente)
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 bg-muted dark:bg-card text-slate-400 rounded-full text-[10px] font-bold">
                                    En attente d'envoi
                                  </span>
                                )}
                              </td>
                              <td className="px-5 py-4 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  {!s.confirmed_at && (
                                    <button
                                      onClick={() => adminConfirmSurveillantMutation.mutate(s.all_ids)}
                                      disabled={adminConfirmSurveillantMutation.isPending}
                                      className="p-2 text-muted-foreground hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-xl transition-colors cursor-pointer disabled:opacity-40"
                                      title="Valider la présence manuellement"
                                    >
                                      <CheckCircle className="w-4 h-4" />
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handlePreviewSurveillantPdf(s.id, s.professor_name)}
                                    className="p-2 text-muted-foreground hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-xl transition-colors cursor-pointer"
                                    title="Voir la convocation (PDF A4)"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDownloadSurveillantPdf(s.id, s.professor_name)}
                                    className="p-2 text-muted-foreground hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-xl transition-colors cursor-pointer"
                                    title="Télécharger PDF"
                                  >
                                    <Download className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => batchEmailSurveillantsMutation.mutate(s.all_ids)}
                                    disabled={batchEmailSurveillantsMutation.isPending}
                                    className="p-2 text-muted-foreground hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-xl transition-colors cursor-pointer disabled:opacity-40"
                                    title="Envoyer email de convocation"
                                  >
                                    <Mail className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 4: PROCTOR EQUITY & WORKLOAD */}
            {activeTab === 'equity' && (
              <div className="p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-foreground">Tableau d’Équité &amp; Charge de Surveillance</h3>
                    <p className="text-xs text-muted-foreground">Répartition équilibrée entre Permanents, Vacataires et Doctorants (seuil surcharge : moyenne + 2h).</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportEquityCsv}
                    disabled={equityRows.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1F3F] hover:bg-[#133A72] text-white px-4 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#DFA642]" />
                    <span>Exporter CSV</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="rounded-2xl border border-border bg-muted/30 p-4">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground">Surveillants</span>
                    <div className="text-2xl font-bold text-foreground mt-1">{equitySummary.total_proctors}</div>
                  </div>
                  <div className="rounded-2xl border border-border bg-muted/30 p-4">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground">Charge Moyenne</span>
                    <div className="text-2xl font-bold text-[#0f2863] dark:text-blue-400 mt-1">{equitySummary.average_hours}h</div>
                  </div>
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 p-4">
                    <span className="text-[10px] font-bold uppercase text-amber-800 dark:text-amber-300">En Surcharge (&gt; moy+2h)</span>
                    <div className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1">{equitySummary.overloaded_count}</div>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 p-4">
                    <span className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300">Taux Confirmation</span>
                    <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">{equitySummary.confirmation_rate}%</div>
                  </div>
                </div>

                {isLoadingEquity ? (
                  <div className="flex justify-center py-12"><Loader2 className="w-7 h-7 animate-spin text-primary" /></div>
                ) : equityRows.length === 0 ? (
                  <p className="py-12 text-center text-sm text-muted-foreground">Aucune surveillance affectée sur cette session.</p>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-border">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-muted/60 text-[10px] uppercase tracking-wider text-muted-foreground border-b border-border">
                        <tr>
                          <th className="px-4 py-3">Enseignant</th>
                          <th className="px-4 py-3">Département</th>
                          <th className="px-4 py-3 text-center">Épreuves</th>
                          <th className="px-4 py-3">Charge (heures)</th>
                          <th className="px-4 py-3 text-center">Confirmées / PV</th>
                          <th className="px-4 py-3 text-center">Équilibre</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {equityRows.map((row: any) => {
                          const maxH = Math.max(equitySummary.average_hours * 1.6, row.total_hours, 2)
                          const pct = Math.min(100, Math.round((row.total_hours / maxH) * 100))
                          return (
                            <tr key={row.professor_id} className="hover:bg-muted/30">
                              <td className="px-4 py-3">
                                <div className="font-bold text-foreground">{row.name}</div>
                                <div className="text-[11px] text-muted-foreground">{row.email}</div>
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">{row.department}</td>
                              <td className="px-4 py-3 text-center font-bold">{row.duties_count}</td>
                              <td className="px-4 py-3 min-w-[160px]">
                                <div className="flex items-center justify-between mb-1 font-mono font-bold">
                                  <span>{row.total_hours}h</span>
                                  <span className="text-[10px] text-muted-foreground">moy. {equitySummary.average_hours}h</span>
                                </div>
                                <div className="h-2 rounded-full bg-muted overflow-hidden">
                                  <div
                                    className={cn(
                                      'h-full rounded-full',
                                      row.equity_status === 'overloaded'
                                        ? 'bg-amber-500'
                                        : row.equity_status === 'underloaded'
                                          ? 'bg-sky-500'
                                          : 'bg-emerald-500'
                                    )}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </td>
                              <td className="px-4 py-3 text-center font-mono">
                                {row.confirmed_count}/{row.duties_count} · {row.signed_count} PV
                              </td>
                              <td className="px-4 py-3 text-center">
                                <span
                                  className={cn(
                                    'px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase',
                                    row.equity_status === 'overloaded'
                                      ? 'bg-amber-100 text-amber-800'
                                      : row.equity_status === 'underloaded'
                                        ? 'bg-sky-100 text-sky-800'
                                        : 'bg-emerald-100 text-emerald-800'
                                  )}
                                >
                                  {row.equity_status === 'overloaded' ? 'Surcharge' : row.equity_status === 'underloaded' ? 'Sous-charge' : 'Équilibré'}
                                </span>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: OVERVIEW / EXAM SCHEDULE */}
            {activeTab === 'overview' && (
              <div className="p-6">
                {isLoadingExams ? (
                  <div className="flex justify-center py-20">
                    <Loader2 className="w-8 h-8 animate-spin text-[#0f2863]" />
                  </div>
                ) : exams?.length === 0 ? (
                  <div className="text-center py-20 text-slate-400 text-sm">
                    Aucun examen trouvé pour cette session.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {exams?.map((exam: any) => {
                      const dateObj = new Date(exam.exam_date || new Date())
                      const seatings = exam.generated_count || 0
                      const sent = exam.sent_count || 0
                      return (
                        <div
                          key={exam.id}
                          className="flex items-center justify-between p-4 rounded-2xl border border-border hover:border-primary/20 dark:hover:border-primary hover:bg-blue-50/20 transition-all"
                        >
                          <div className="flex items-center gap-4">
                            <div className="w-14 h-14 rounded-2xl bg-[#0f2863] text-white flex flex-col items-center justify-center shrink-0 shadow-md">
                              <span className="text-[10px] font-bold uppercase text-amber-300">
                                {dateObj.toLocaleString('fr-FR', { month: 'short' })}
                              </span>
                              <span className="text-2xl font-bold leading-none">{dateObj.getDate()}</span>
                            </div>
                            <div>
                              <p className="font-bold text-foreground dark:text-white text-sm">{exam.module?.name || 'Module'}</p>
                              <div className="flex items-center gap-3 mt-1 flex-wrap">
                                <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                                  <Users className="w-3.5 h-3.5 text-slate-400" /> {exam.group?.name || '—'}
                                </span>
                                <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                                  <Clock className="w-3.5 h-3.5 text-slate-400" /> {exam.start_time?.substring(0, 5) || '--:--'} ({exam.duration_minutes || 120} min)
                                </span>
                                <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                                  <MapPin className="w-3.5 h-3.5 text-slate-400" /> {exam.room?.name || '—'}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Convocations</p>
                              <p className="text-sm font-bold text-foreground">
                                {seatings} générées · {sent} envoyées
                              </p>
                            </div>
                            {seatings > 0 ? (
                              <span className="px-3 py-1 bg-emerald-50 text-emerald-600 border border-emerald-200 rounded-full text-[11px] font-bold">
                                Prêt
                              </span>
                            ) : (
                              <span className="px-3 py-1 bg-muted text-slate-400 rounded-full text-[11px] font-bold">
                                En attente
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 📋 MODAL: STUDENT DETAILED EXAM SCHEDULE */}
        {selectedStudentDetail && createPortal(
          <div className="fixed inset-0 z-[99998] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200">
            <div className="bg-card rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-sm overflow-hidden border border-slate-200/80 dark:border-slate-700/60">
              {/* Modal Header */}
              <div className="relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-[#0f2863] to-blue-700" />
                <div className="relative z-10 p-6 flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur border border-white/20 text-white flex items-center justify-center text-2xl font-bold shadow-sm">
                      {(selectedStudentDetail.student_name || 'E').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-full text-[9px] font-bold uppercase tracking-wider">
                          Étudiant ENCG
                        </span>
                      </div>
                      <h3 className="text-xl font-bold text-white">
                        {selectedStudentDetail.student_name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="font-mono text-[11px] font-bold text-blue-200 bg-white/10 px-2 py-0.5 rounded">
                          CNE: {selectedStudentDetail.cne || '—'}
                        </span>
                        <span className="text-blue-200 text-xs">·</span>
                        <span className="font-mono text-[11px] font-bold text-blue-200 bg-white/10 px-2 py-0.5 rounded">
                          CIN: {selectedStudentDetail.cin || '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedStudentDetail(null)}
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Student Metadata Card */}
              <div className="p-4 bg-muted/50 dark:bg-slate-800/60 border-b border-border grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 font-medium block text-[10px] uppercase">Filière</span>
                  <span className="font-bold text-foreground">{selectedStudentDetail.filiere_name || selectedStudentDetail.filiere || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block text-[10px] uppercase">Affectation Amphi</span>
                  <span className="font-bold text-[#0f2863] dark:text-blue-400">{selectedStudentDetail.room_name || selectedStudentDetail.exams?.[0]?.room_name || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block text-[10px] uppercase">N° Table</span>
                  <span className="font-bold font-mono text-emerald-600">{selectedStudentDetail.seat_number ? `N° ${selectedStudentDetail.seat_number}` : '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block text-[10px] uppercase">Token QR</span>
                  <span className="font-mono text-[10px] text-muted-foreground truncate block">{selectedStudentDetail.qr_token || 'À générer'}</span>
                </div>
              </div>

              {/* Exam List */}
              <div className="p-6 flex-1 overflow-y-auto max-h-[400px]">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-bold text-foreground dark:text-white text-xs uppercase tracking-wider flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#0f2863]" />
                    Épreuves Assignées ({selectedStudentDetail.exams?.length || 0} modules)
                  </h4>
                  <span className="text-xs text-slate-400">Session d'Examens</span>
                </div>

                <div className="border border-slate-200/80 dark:border-slate-700/80 rounded-2xl overflow-hidden shadow-sm">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-muted/50 dark:bg-slate-800/80 border-b border-slate-200/80 dark:border-slate-700/80 text-[10px] font-bold uppercase text-slate-400">
                        <th className="px-4 py-2.5">#</th>
                        <th className="px-4 py-2.5">Module / Épreuve</th>
                        <th className="px-4 py-2.5">Date & Heure</th>
                        <th className="px-4 py-2.5">Salle</th>
                        <th className="px-4 py-2.5 text-center">Place</th>
                        <th className="px-4 py-2.5 text-center">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedStudentDetail.exams?.map((ex: any, idx: number) => (
                        <tr key={ex.id || idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="px-4 py-3">
                            <span className="w-6 h-6 rounded-full bg-muted dark:bg-card text-muted-foreground font-bold flex items-center justify-center text-[10px]">{idx + 1}</span>
                          </td>
                          <td className="px-4 py-3 font-bold text-[12px] text-foreground max-w-[200px]">
                            {ex.exam_name}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="font-medium text-muted-foreground">
                                {ex.exam_date ? new Date(ex.exam_date).toLocaleDateString('fr-FR') : '—'}
                              </span>
                              {ex.start_time && (
                                <span className="font-bold text-[#0f2863] dark:text-blue-400 bg-primary/5 dark:bg-blue-950 px-1.5 rounded text-[10px]">
                                  {ex.start_time.substring(0, 5)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-muted dark:bg-card text-muted-foreground dark:text-foreground rounded-md font-medium">
                              <MapPin className="w-2.5 h-2.5 text-indigo-400" />
                              {ex.room_name || '—'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="font-mono font-bold text-[11px] text-[#0f2863] dark:text-blue-400 bg-primary/5 dark:bg-blue-950 px-2 py-0.5 rounded-md border border-primary/20 dark:border-primary">
                              {ex.seat_number ? `N° ${ex.seat_number}` : '—'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {ex.sent_at ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-full text-[10px] font-bold">
                                <CheckCircle className="w-3 h-3" /> Envoyé
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-muted dark:bg-card text-slate-400 rounded-full text-[10px] font-bold">
                                <Clock className="w-3 h-3" /> En attente
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 px-5 border-t border-border bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const seatingId = selectedStudentDetail.all_seating_ids?.[0]
                    if (seatingId) {
                      handlePreviewStudentPdf(seatingId, selectedStudentDetail.student_name)
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-card border border-border text-slate-700 dark:text-foreground hover:border-blue-400 hover:text-primary rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm"
                >
                  <Eye className="w-3.5 h-3.5" /> Aperçu PDF
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      handleDownloadStudentPdf(selectedStudentDetail.all_seating_ids?.[0], selectedStudentDetail.student_name)
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-foreground hover:bg-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Télécharger
                  </button>
                  <button
                    onClick={() => setSelectedStudentDetail(null)}
                    className="inline-flex items-center gap-2 px-5 py-2 bg-[#0f2863] hover:bg-[#153a8a] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md"
                  >
                    Fermer
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* 🚨 MODAL: FLASH ALERT SALLE */}
        {flashAlertModalOpen && createPortal(
          <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-sm z-[99998] flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-card rounded-2xl max-w-md w-full overflow-hidden shadow-sm border border-border">
              <div className="p-5 bg-gradient-to-r from-amber-500 to-amber-600 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                    <Zap className="w-5 h-5 text-white fill-white" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">Alerte Flash Salle</h3>
                    <p className="text-xs text-amber-100">Diffusion d'urgence multi-canal (SMS & WhatsApp)</p>
                  </div>
                </div>
                <button
                  onClick={() => setFlashAlertModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-foreground uppercase tracking-wider mb-2">
                    Salle ou Amphithéâtre Concerné
                  </label>
                  <select
                    value={flashRoomName}
                    onChange={(e) => setFlashRoomName(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-border bg-card text-xs font-bold text-foreground outline-none rounded-[var(--control-radius)]"
                  >
                    <option value="Amphithéâtre A">Amphithéâtre A</option>
                    <option value="Amphithéâtre B">Amphithéâtre B</option>
                    <option value="Amphithéâtre C">Amphithéâtre C</option>
                    <option value="Salle 1">Salle 1</option>
                    <option value="Salle 2">Salle 2</option>
                    <option value="Salle 3">Salle 3</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-foreground uppercase tracking-wider mb-2">
                    Message d'Urgence
                  </label>
                  <textarea
                    rows={4}
                    value={flashMessage}
                    onChange={(e) => setFlashMessage(e.target.value)}
                    placeholder="Ex: URGENT ENCG - L'examen de Comptabilité prévu en Salle 4 est transféré en Amphi B à 09h30 !"
                    className="w-full px-3.5 py-2.5 border border-border bg-card text-xs text-foreground placeholder-slate-400 outline-none rounded-[var(--control-radius)]"
                  />
                </div>
              </div>

              <div className="p-4 px-6 border-t border-border bg-muted/50 dark:bg-slate-800/40 flex items-center justify-end gap-3">
                <button
                  onClick={() => setFlashAlertModalOpen(false)}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-foreground rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  onClick={handleSendFlashAlert}
                  disabled={isSendingFlash}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-2 shadow-md shadow-amber-500/20 cursor-pointer"
                >
                  {isSendingFlash ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 fill-white" />}
                  <span>Envoyer l'Alerte</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* 📄 MODAL: PDF FULLSCREEN PREVIEW */}
        {(previewState || previewLoading) && createPortal(
          <div
            className="fixed inset-0 z-[99999] flex flex-col bg-slate-950/85 backdrop-blur-md p-2 sm:p-4 md:p-6 animate-in fade-in duration-200"
            onClick={closePreview}
            role="dialog"
            aria-modal="true"
            aria-label="Aperçu convocation PDF"
          >
            <div
              className="flex h-full w-full max-w-[1500px] mx-auto flex-col overflow-hidden rounded-2xl border border-white/20 bg-card shadow-[0_30px_90px_rgba(0,0,0,0.6)]"
              onClick={(event) => event.stopPropagation()}
            >
              {/* Header Toolbar */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-gradient-to-r from-[#0f2863] via-[#163a87] to-[#1e4ba6] px-4 sm:px-6 py-3.5 text-white">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 shadow-inner">
                    <FileText className="h-5 w-5 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm sm:text-base font-bold uppercase tracking-wide">
                        Convocation Officielle ENCG Fès
                      </p>
                      <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-200">
                        <BadgeCheck className="h-3 w-3 text-emerald-300" /> Format A4
                      </span>
                    </div>
                    <p className="truncate text-xs text-blue-100 font-medium">
                      {previewState?.studentName
                        ? `Étudiant : ${previewState.studentName}`
                        : 'Document officiel prêt pour impression'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {previewState?.url && (
                    <>
                      <button
                        type="button"
                        onClick={() => window.open(previewState.url, '_blank')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 px-3 py-2 text-xs font-bold text-white transition-all cursor-pointer shadow-sm"
                        title="Ouvrir dans un nouvel onglet"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-sky-300" />
                        <span className="hidden md:inline">Nouvel onglet</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const iframe = document.getElementById('convocation-pdf-preview') as HTMLIFrameElement | null
                          iframe?.contentWindow?.print()
                        }}
                        className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 px-3 py-2 text-xs font-bold text-white transition-all cursor-pointer shadow-sm"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>Imprimer</span>
                      </button>
                      <a
                        href={previewState.url}
                        download={`Convocation_${(previewState.studentName || 'encg').replace(/\s+/g, '_')}.pdf`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-[#0f2863] transition-all cursor-pointer shadow-md"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Télécharger</span>
                      </a>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={closePreview}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/25 border border-white/20 text-white transition-colors cursor-pointer ml-1"
                    aria-label="Fermer l'aperçu"
                    title="Fermer (Échap)"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* PDF Viewer Body */}
              <div className="relative flex min-h-0 flex-1 flex-col bg-muted dark:bg-card p-2 sm:p-4">
                <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-slate-200 shadow-inner flex flex-col">
                  {previewLoading && (
                    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-white/95 backdrop-blur-sm">
                      <Loader2 className="h-9 w-9 animate-spin text-[#0f2863]" />
                      <p className="text-sm font-bold text-slate-700">Chargement de la convocation…</p>
                    </div>
                  )}

                  {previewState?.url ? (
                    <iframe
                      id="convocation-pdf-preview"
                      title="Aperçu convocation"
                      src={`${previewState.url}#view=FitH&toolbar=1&navpanes=0`}
                      className="h-full w-full flex-1 border-0 bg-card"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-400 text-sm font-medium">
                      Aucun document à afficher.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* MODAL: AFFECTATION MANUELLE & SUR-MESURE DES SURVEILLANTS */}
        {selectedSessionId && (
          <ManualProctorAssignmentModal
            isOpen={isManualAssignModalOpen}
            onClose={() => setIsManualAssignModalOpen(false)}
            sessionId={selectedSessionId}
            onSuccess={() => {
              refetchStats()
              refetchList()
            }}
          />
        )}
      </div>
    </div>
  )
}
