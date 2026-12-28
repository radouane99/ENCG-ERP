import { flushOfflineQueue } from '@shared/lib/offlineQueue'
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, Printer, Search, CheckCircle2, XCircle, AlertTriangle, Clock, Sparkles, FileText, Lock, ShieldAlert, UserX, Check, X, Camera, QrCode, Grid, List, Volume2, VolumeX, CheckSquare, Zap, FileCheck, Package, ChevronDown } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@shared/lib/api'
import { examsApi } from '@shared/api/exams'
import { openAuthenticatedUrl } from '@shared/lib/documentAccess';
import { cn } from '@shared/lib/utils';
import { Button } from '@shared/components/ui/Button';
import { Spinner } from '@shared/components/ui/Spinner';
import { toast } from 'sonner';
import { QRCodeSVG } from 'qrcode.react';
import { useAuthStore } from '@stores/authStore';

interface Candidate {
  id: number
  seating_id?: number
  student_id?: number
  cne: string
  name: string
  seat_number: string | number
  status: 'present' | 'absent' | 'late' | 'unrecorded'
  qr_token?: string
  has_fraud?: boolean
  fraud_details?: string
  checkin_time?: string
}

interface IncidentReport {
  id: number
  student_name: string
  cne: string
  type: 'fraude' | 'retard' | 'usurpation' | 'refus_signature' | 'perturbation'
  description: string
  confiscated_items: string
  timestamp: string
  reported_by: string
}

export default function AdminExamSurveillanceHubPage() {
  const { id } = useParams();
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // Authenticated user profile
  const authUser = useAuthStore((s) => s.user)
  const storedUser = authUser || (() => {
    try {
      return JSON.parse(localStorage.getItem('auth_user') || '{}')
    } catch {
      return {}
    }
  })()

  // View Mode: 'list' | 'grid' (Plan de Salle Visual Grid)
  // View Mode: 'list' | 'grid' (Plan de Salle Visual Grid)
const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  
  // Sound Feedback
  // Sound Feedback
const [soundEnabled, setSoundEnabled] = useState(true);

  // Detect Professor View Mode
  const isProfessorView = window.location.pathname.includes('/professor/') || !!localStorage.getItem('auth_user_role')?.includes('professor')

  // Admin / Professor Supervisor Mode & Exam Metadata
  // Admin / Professor Supervisor Mode & Exam Metadata
const [adminSupervisorName, setAdminSupervisorName] = useState(storedUser?.name ? `${storedUser.name} (${isProfessorView ? 'Surveillant' : 'Responsable'})` : (isProfessorView ? 'Surveillant de Salle' : 'Responsable d\'Examen'));
  const [customCopiesCount, setCustomCopiesCount] = useState<number | ''>('');

  // Offline PWA Sync State
  // Offline PWA Sync State
const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);

  // Signature Mode: Digital Stamp vs Pad Canvas
  // Signature Mode: Digital Stamp vs Pad Canvas
const [signatureMode, setSignatureMode] = useState<'digital' | 'pad'>('digital');

  // Search & Filter
  // Search & Filter
const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'present' | 'absent' | 'late' | 'fraud'>('all');


  // Fraud Modal State
  // Fraud Modal State
const [showFraudModal, setShowFraudModal] = useState(false);
  const [selectedStudentForFraud, setSelectedStudentForFraud] = useState<Candidate | null>(null);
  const [fraudType, setFraudType] = useState<'fraude' | 'retard' | 'usurpation' | 'refus_signature' | 'perturbation'>('fraude');
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const [sanctionScope, setSanctionScope] = useState<'module' | 'semestre' | 'exclusion'>('module');
  const [isSanctionDropdownOpen, setIsSanctionDropdownOpen] = useState(false);
  const [fraudDescription, setFraudDescription] = useState('');
  const [confiscatedItems, setConfiscatedItems] = useState('');
  const [incidentsList, setIncidentsList] = useState<IncidentReport[]>([]);

  // Camera QR Scanner Modal State
  // Camera QR Scanner Modal State
const [showQrScanModal, setShowQrScanModal] = useState(false);
  const [scannedQrToken, setScannedQrToken] = useState('');

  // Printable PV Preview Modal State
  // Printable PV Preview Modal State
const [showPvPreviewModal, setShowPvPreviewModal] = useState(false);

  // Signature & Lock State (Separated for Principal & Secondary Professors)
  // Signature & Lock State (Separated for Principal & Secondary Professors)
const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [signingSupervisorRole, setSigningSupervisorRole] = useState<'principal' | 'secondary'>('secondary');
  const [principalSignatureUrl, setPrincipalSignatureUrl] = useState('');
  const [secondarySignatureUrl, setSecondarySignatureUrl] = useState('');
  const [isDrawing, setIsDrawing] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [hasDrawn, setHasDrawn] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [isPvLocked, setIsPvLocked] = useState(false);
  const [pvLockSeal, setPvLockSeal] = useState<string | null>(null);

  // Candidate State bound to DB
  // Candidate State bound to DB
const [candidates, setCandidates] = useState<Candidate[]>([]);

  // Sound Synth Generator
  const playAudioFeedback = (type: 'present' | 'absent' | 'fraud' | 'click') => {
    if (!soundEnabled) return
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)

      if (type === 'present') {
        osc.frequency.setValueAtTime(587.33, ctx.currentTime)
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08)
        gain.gain.setValueAtTime(0.15, ctx.currentTime)
        osc.start()
        osc.stop(ctx.currentTime + 0.22)
      } else if (type === 'absent') {
        osc.frequency.setValueAtTime(330, ctx.currentTime)
        gain.gain.setValueAtTime(0.12, ctx.currentTime)
        osc.start()
        osc.stop(ctx.currentTime + 0.15)
      } else if (type === 'fraud') {
        osc.frequency.setValueAtTime(880, ctx.currentTime)
        osc.frequency.setValueAtTime(440, ctx.currentTime + 0.1)
        gain.gain.setValueAtTime(0.2, ctx.currentTime)
        osc.start()
        osc.stop(ctx.currentTime + 0.3)
      } else {
        osc.frequency.setValueAtTime(600, ctx.currentTime)
        gain.gain.setValueAtTime(0.08, ctx.currentTime)
        osc.start()
        osc.stop(ctx.currentTime + 0.08)
      }
    } catch {}
  }

  // 1. Fetch Real Exam Details & Seatings from DB (Real-time polling for dual proctors synchronization)
  // 1. Fetch Real Exam Details & Seatings from DB (Real-time polling for dual proctors synchronization)
const { data: detailsData, isLoading: isLoadingDetails } = useQuery({
    queryKey: ['admin-exam-details', id],
    queryFn: async () => {
        const res = await api.get(`/exam-planning/${id}/details`);
        return res.data?.data || res.data;
    },
    refetchInterval: 2500,
    enabled: !!id
});

  // 👥 Extract Real Proctors & Supervisors from DB
  const surveillancesList: any[] = Array.isArray(detailsData?.surveillances) ? detailsData.surveillances : []
  
  const principalSurv = surveillancesList.find((s: any) => {
    const r = (s.role || '').toLowerCase()
    return r.includes('principal') || r.includes('president') || r.includes('responsable')
  }) || surveillancesList[0]

  const secondarySurv = surveillancesList.find((s: any) => s.id !== principalSurv?.id)

  // Emergency 1-Click Proctor Replacement State (Jour J)
  const [replacingSurv, setReplacingSurv] = useState<{ id: number; label: string; currentName: string } | null>(null)
  const [replacementSearch, setReplacementSearch] = useState('')
  const [replacementReason, setReplacementReason] = useState('')
  const [replacementLoading, setReplacementLoading] = useState(false)
  const [replacementCandidates, setReplacementCandidates] = useState<any[]>([])
  const [isSubmittingReplacement, setIsSubmittingReplacement] = useState(false)

  // Feature 3: Copies Discrepancy Reason & Feature 9: Pre-Flight Offline Cache
  const [copiesDiscrepancyReason, setCopiesDiscrepancyReason] = useState('')
  const [offlineSnapshotAt, setOfflineSnapshotAt] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem(`encg_exam_offline_snapshot_${id}`)
      return raw ? (JSON.parse(raw)?.cachedAt ?? null) : null
    } catch {
      return null
    }
  })

  const handlePrepareOfflineMode = () => {
    if (!detailsData || !id) {
      toast.error('Données de l’épreuve non chargées.')
      return
    }
    try {
      const cachedAt = new Date().toISOString()
      localStorage.setItem(
        `encg_exam_offline_snapshot_${id}`,
        JSON.stringify({ exam: detailsData.exam, seatings: detailsData.seatings, surveillances: detailsData.surveillances, cachedAt })
      )
      setOfflineSnapshotAt(cachedAt)
      toast.success(`Mode Hors-Ligne prêt : ${detailsData.seatings?.length ?? 0} candidat(s) & tokens QR mis en cache local !`)
    } catch {
      toast.error('Espace de stockage local insuffisant pour le cache hors-ligne.')
    }
  }

  const handleDownloadRoomKit = () => {
    const apiUrl = api.defaults.baseURL || '/api'
    openAuthenticatedUrl(`${apiUrl}/exam-planning/${id}/room-kit-zip`)
  }

  const openReplacementModal = async (surv: any, label: string, currentName: string) => {
    if (!surv?.id || !id) return
    setReplacingSurv({ id: Number(surv.id), label, currentName })
    setReplacementSearch('')
    setReplacementReason('')
    setReplacementLoading(true)
    try {
      const list = await examsApi.getAvailableReplacements(Number(id))
      setReplacementCandidates(Array.isArray(list) ? list : [])
    } catch {
      setReplacementCandidates([])
    } finally {
      setReplacementLoading(false)
    }
  }

  const handleConfirmReplacement = async (replacementProfessorId: number) => {
    if (!replacingSurv || !id) return
    setIsSubmittingReplacement(true)
    try {
      const res = await examsApi.replaceProctor(Number(id), {
        surveillance_id: replacingSurv.id,
        replacement_professor_id: replacementProfessorId,
        reason: replacementReason.trim() || undefined,
      })
      toast.success(res?.message || 'Remplacement effectué avec succès.')
      setReplacingSurv(null)
      await queryClient.invalidateQueries({ queryKey: ['admin-exam-details', id] })
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Impossible d’effectuer ce remplacement.')
    } finally {
      setIsSubmittingReplacement(false)
    }
  }

  const principalSupervisorName = principalSurv?.professor?.user?.name 
    || principalSurv?.professor?.name 
    || 'Surveillant Principal'

  const principalSupervisorEmail = principalSurv?.professor?.user?.email 
    || principalSurv?.professor?.email 
    || ''

  const currentUserName = storedUser?.name || authUser?.name || ''
  const currentUserEmail = storedUser?.email || authUser?.email || ''
  const currentUserId = storedUser?.id || authUser?.id || null

  const isCurrentUserPrincipal = Boolean(
    (currentUserId && principalSurv?.professor?.user?.id === currentUserId) ||
    (currentUserEmail && principalSupervisorEmail && currentUserEmail.toLowerCase() === principalSupervisorEmail.toLowerCase()) ||
    (currentUserName && principalSupervisorName !== 'Surveillant Principal' && (
      currentUserName.toLowerCase().includes(principalSupervisorName.toLowerCase()) ||
      principalSupervisorName.toLowerCase().includes(currentUserName.toLowerCase())
    ))
  )

  const secondarySupervisorName = secondarySurv?.professor?.user?.name 
    || secondarySurv?.professor?.name 
    || (!isCurrentUserPrincipal && storedUser?.name ? storedUser.name : 'Surveillant Secondaire')

  const secondarySupervisorEmail = secondarySurv?.professor?.user?.email 
    || secondarySurv?.professor?.email 
    || (!isCurrentUserPrincipal && storedUser?.email ? storedUser.email : '')

  useEffect(() => {
    if (isCurrentUserPrincipal) {
      setSigningSupervisorRole('principal')
    } else {
      setSigningSupervisorRole('secondary')
    }
  }, [isCurrentUserPrincipal])

  // 2. Fetch Live Stats
  useQuery({
    queryKey: ['admin-exam-live-stats', id],
    queryFn: async () => {
        const res = await api.get(`/exam-planning/${id}/live-stats`);
        return res.data?.data || res.data;
    },
    refetchInterval: 2500,
    enabled: !!id
});

  // 3. Fetch Incidents from DB
  // 3. Fetch Incidents from DB
const { data: dbIncidentsData } = useQuery({
    queryKey: ['admin-exam-incidents', id],
    queryFn: async () => {
        const res = await api.get('/exam-incidents', { params: { exam_id: id } });
        return res.data?.data || res.data || [];
    },
    refetchInterval: 2500,
    enabled: !!id
});

  // Synchronize only incidents explicitly associated with this exam.
  useEffect(() => {
    if (!id) return
    flushOfflineQueue<any>(sessionStorage, 'encg_exam_incidents_queue', async item => {
      if (String(item.exam_id) !== String(id) || !item.student?.id) throw new Error('Incident requires its original exam context')
      await api.post('/exam-incidents', { exam_id: Number(id), student_id: item.student.id, type: 'fraude', description: item.description, confiscated_items: item.confiscated_items || null })
    }).then(result => {
      if (result.sent) {
        queryClient.invalidateQueries({ queryKey: ['admin-exam-incidents', id] })
        queryClient.invalidateQueries({ queryKey: ['admin-exam-details', id] })
      }
    }).catch(() => toast.error('Les incidents hors ligne sont conservés; leur synchronisation a échoué.'))
  }, [id, queryClient])
  // Lock & Signature state initialization from DB
  useEffect(() => {
    if (detailsData?.exam) {
      if (detailsData.exam.is_locked) {
        setIsPvLocked(true)
        setPvLockSeal(detailsData.exam.seal || '')
      }
      if (detailsData.exam.principal_signature) {
        setPrincipalSignatureUrl(detailsData.exam.principal_signature)
      } else {
        setPrincipalSignatureUrl('')
      }
      if (detailsData.exam.secondary_signature) {
        setSecondarySignatureUrl(detailsData.exam.secondary_signature)
      } else {
        setSecondarySignatureUrl('')
      }
      // ONLY set personal signatureDataUrl for current user's role
      if (isCurrentUserPrincipal) {
        setSignatureDataUrl(detailsData.exam.principal_signature || '')
      } else {
        setSignatureDataUrl(detailsData.exam.secondary_signature || '')
      }
    }
  }, [detailsData?.exam, id, isCurrentUserPrincipal])

  // Populate Incidents from DB
  useEffect(() => {
    const rawIncidents = Array.isArray(dbIncidentsData) && dbIncidentsData.length > 0 
      ? dbIncidentsData 
      : (Array.isArray(detailsData?.incidents) ? detailsData.incidents : [])

    if (rawIncidents.length > 0) {
      const seen = new Set<string>()
      const uniqueRaw = rawIncidents.filter((inc: any) => {
        const key = (inc.student_id || inc.student?.id || inc.cne || inc.student?.cne || inc.student_name || '').toString().toLowerCase().trim()
        if (!key || seen.has(key)) return false
        seen.add(key)
        return true
      })

      const mappedIncidents: IncidentReport[] = uniqueRaw.map((inc: any) => ({
        id: inc.id,
        student_name: inc.student_name || inc.student?.user?.name || `${inc.student?.first_name || ''} ${inc.student?.last_name || ''}`.trim() || 'Étudiant',
        cne: inc.cne || inc.student?.cne || 'N/A',
        type: inc.type || 'fraude',
        description: inc.description || inc.details || 'Incident signalé',
        confiscated_items: inc.confiscated_items || '',
        timestamp: inc.created_at ? new Date(inc.created_at).toLocaleTimeString('fr-FR') : 'Récemment',
        reported_by: inc.reporter?.name || adminSupervisorName
      }))
      setIncidentsList(mappedIncidents)
    }
  }, [dbIncidentsData, detailsData?.incidents, adminSupervisorName])

  // Candidate identity, room and presence come exclusively from the seating plan.
  useEffect(() => {
    if (!detailsData) return
    const incidents = Array.isArray(detailsData.incidents) ? detailsData.incidents : []
    const incidentStudents = new Set(incidents.map((incident: any) => Number(incident.student_id)))
    let pending: any[] = []
    try { const stored: unknown = JSON.parse(sessionStorage.getItem(`offline_emargement_queue_${id}`) || '[]'); if (Array.isArray(stored)) pending = stored } catch { /* Preserve malformed storage for review. */ }
    setCandidates((detailsData.seatings || []).map((seat: any) => {
      const queued = [...pending].reverse().find(item => item.seating_id === seat.id)
      const status = queued?.status || (['present', 'absent', 'late'].includes(seat.status) ? seat.status : seat.is_present === true ? 'present' : seat.is_present === false ? 'absent' : 'unrecorded')
      return { id: seat.id, seating_id: seat.id, student_id: seat.student_id,
        cne: seat.cne || seat.student?.cne || '—', name: seat.student_name || seat.student?.user?.name || '—',
        seat_number: seat.seat_number ? `N° ${String(seat.seat_number).padStart(2, '0')}` : '—',
        qr_token: seat.qr_token, status, has_fraud: incidentStudents.has(Number(seat.student_id)),
        checkin_time: seat.is_present === true && seat.updated_at ? new Date(seat.updated_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : undefined,
      }
    }))
  }, [detailsData, id])

  // Mutation to update attendance in DB
  const updateAttendanceMutation = useMutation({
    mutationFn: async ({ seating_id, student_id, status }: { seating_id?: number; student_id?: number; status: 'present' | 'absent' | 'late' }) => {
      return api.post(`/exam-planning/${id}/update-seating-status`, { seating_id, student_id, status }, { suppressToast: true } as any)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-exam-details', id] })
      queryClient.invalidateQueries({ queryKey: ['admin-exam-live-stats', id] })
    }
  })

  const { mutateAsync: syncAttendance } = updateAttendanceMutation
  useEffect(() => {
    const key = `offline_emargement_queue_${id}`
    try { setOfflineQueueCount(JSON.parse(sessionStorage.getItem(key) || '[]').length) } catch { /* Keep malformed local data for review. */ }
    const handleOnline = async () => {
      setIsOnline(true)
      try {
        const result = await flushOfflineQueue<any>(sessionStorage, key, item => syncAttendance({ seating_id: item.seating_id, student_id: item.student_id, status: item.status }))
        setOfflineQueueCount(result.remaining)
        if (result.sent) toast.success(`${result.sent} émargement(s) confirmé(s) par le serveur.`)
        if (result.failed) toast.warning(`${result.failed} pointage(s) conservé(s) pour une prochaine tentative.`)
      } catch { toast.error('Synchronisation impossible. Les pointages locaux sont conservés.') }
    }
    const handleOffline = () => { setIsOnline(false); toast.warning('Connexion interrompue. Vos pointages restent enregistrés localement.') }
    window.addEventListener('online', handleOnline); window.addEventListener('offline', handleOffline)
    return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline) }
  }, [id, syncAttendance])
  // Update candidate status handler
  const handleToggleStatus = async (candidate: Candidate, newStatus: 'present' | 'absent' | 'late') => {
    if (isPvLocked) { toast.error('PV verrouillé.'); return false }
    const payload = { seating_id: candidate.seating_id, student_id: candidate.student_id, status: newStatus }
    try {
      if (!navigator.onLine) throw new Error('offline')
      await syncAttendance(payload)
      playAudioFeedback(newStatus === 'present' ? 'present' : 'absent')
      toast.success(`${candidate.name} : pointage confirmé.`)
      return true
    } catch (error: any) {
      if (error?.response) { toast.error(error.response.data?.message || 'Pointage refusé.'); return false }
      try {
        const key = `offline_emargement_queue_${id}`
        const queue: unknown = JSON.parse(sessionStorage.getItem(key) || '[]')
        if (!Array.isArray(queue)) throw new Error('File invalide')
        const next = [...queue.filter(item => item.seating_id !== candidate.seating_id), { ...payload, timestamp: Date.now() }]
        sessionStorage.setItem(key, JSON.stringify(next))
        setOfflineQueueCount(next.length)
        setCandidates(previous => previous.map(item => item.id === candidate.id ? { ...item, status: newStatus } : item))
        toast.warning('Pointage local, en attente de confirmation serveur.')
      } catch { toast.error('Pointage non enregistré. Réessayez sans fermer cette page.') }
      return false
    }
  }

  const setBatchAttendance = async (status: 'present' | 'absent') => {
    if (isPvLocked) { toast.error('PV verrouillé.'); return }
    const toastId = toast.loading('Enregistrement des pointages de la salle…')
    try {
      await api.post(`/exam-planning/${id}/batch-update-attendance`, { status }, { suppressToast: true } as any)
      await queryClient.invalidateQueries({ queryKey: ['admin-exam-details', id] })
      queryClient.invalidateQueries({ queryKey: ['admin-exam-live-stats', id] })
      toast.success('Pointages confirmés par le serveur.', { id: toastId })
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Action non enregistrée. Réessayez lorsque la connexion est disponible.', { id: toastId })
    }
  }
  const handleMarkAllPresent = () => setBatchAttendance('present')
  const handleResetAllAbsent = () => setBatchAttendance('absent')

  // Process QR Code Scan
  const handleProcessScanCode = async () => {
    if (!scannedQrToken.trim()) return
    const token = scannedQrToken.trim().toUpperCase()
    
    const matches = candidates.filter(c => c.qr_token?.toUpperCase() === token || c.cne.toUpperCase() === token)
    const candidate = matches.length === 1 ? matches[0] : undefined
    
    if (candidate) {
      if (!await handleToggleStatus(candidate, 'present')) return
      setScannedQrToken('')
      setShowQrScanModal(false)
    } else {
      playAudioFeedback('fraud')
      toast.error('❌ Convocation introuvable pour ce code.')
    }
  }

  // Open Fraud Modal
  const handleOpenFraudModal = (candidate: Candidate) => {
    if (isPvLocked) {
      toast.error('Le PV d\'examen est verrouillé.')
      return
    }
    setSelectedStudentForFraud(candidate)
    setFraudType('fraude')
    setFraudDescription('')
    setConfiscatedItems('')
    setShowFraudModal(true)
  }

  // Submit Fraud Report
  const handleSubmitFraudReport = async () => {
    if (!selectedStudentForFraud || fraudDescription.trim().length < 5) {
      toast.error("Veuillez préciser les faits constatés (5 caractères minimum).")
      return
    }
    const studentId = selectedStudentForFraud.student_id || selectedStudentForFraud.id
    const payload = { exam_id: Number(id), student_id: studentId, type: fraudType, description: fraudDescription.trim(), confiscated_items: confiscatedItems }
    const toastId = toast.loading("Enregistrement du signalement...")
    try {
      await api.post('/exam-incidents', payload, { suppressToast: true } as any)
      queryClient.invalidateQueries({ queryKey: ['admin-exam-incidents', id] })
      queryClient.invalidateQueries({ queryKey: ['admin-exam-details', id] })
      setShowFraudModal(false)
      toast.success('Signalement enregistré pour instruction. La présence et la note restent distinctes.', { id: toastId })
    } catch (error: any) {
      if (error?.response) {
        toast.error(error.response.data?.message || 'Signalement refusé par le serveur.', { id: toastId })
        return
      }
      try {
        const key = 'encg_exam_incidents_queue'
        const queue: unknown = JSON.parse(sessionStorage.getItem(key) || '[]')
        if (!Array.isArray(queue)) throw new Error('File invalide')
        sessionStorage.setItem(key, JSON.stringify([...queue, { ...payload, student: { id: studentId } }]))
        setShowFraudModal(false)
        toast.warning('Signalement conservé sur cet appareil, en attente de transmission. Il ne figure pas encore au dossier serveur.', { id: toastId })
      } catch {
        toast.error('Enregistrement impossible. Gardez cette fenêtre et réessayez; le signalement n’a pas été transmis.', { id: toastId })
      }
    }
  }


  // Canvas Signature
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    setIsDrawing(true)
    setHasDrawn(true)

    const rect = canvas.getBoundingClientRect()
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
    ctx.beginPath()
    ctx.moveTo(clientX - rect.left, clientY - rect.top)
  }

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const rect = canvas.getBoundingClientRect()
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
    ctx.lineTo(clientX - rect.left, clientY - rect.top)
    ctx.strokeStyle = '#1a3673'
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.stroke()
  }

  const stopDrawing = () => {
    setIsDrawing(false)
  }

  const clearCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasDrawn(false)
  }

  const handleSaveSignature = async () => {
    let signatureToSave = 'DIGITAL_CERTIFIED_STAMP_ENCG'
    if (signatureMode === 'pad') {
      const canvas = canvasRef.current
      if (!canvas || !hasDrawn) {
        toast.error('Veuillez apposer votre signature manuelle dans le cadre avant de valider.')
        return
      }
      signatureToSave = canvas.toDataURL('image/png')
    }
    
    const signerName = signingSupervisorRole === 'principal' ? principalSupervisorName : secondarySupervisorName

    try {
      await api.post(`/exam-planning/${id}/save-signature`, {
        signature_data: signatureToSave,
        supervisor_name: signerName,
        role: signingSupervisorRole
      }, { suppressToast: true } as any)
    if (signingSupervisorRole === 'principal') {
      setPrincipalSignatureUrl(signatureToSave)
      if (isCurrentUserPrincipal) {
        setSignatureDataUrl(signatureToSave)
      }
    } else {
      setSecondarySignatureUrl(signatureToSave)
      if (!isCurrentUserPrincipal) {
        setSignatureDataUrl(signatureToSave)
      }
    }
    setShowSignatureModal(false)

      queryClient.invalidateQueries({ queryKey: ['admin-exam-details', id] })
      toast.success(`✍️ Signature enregistrée pour le ${signingSupervisorRole === 'principal' ? `Surveillant Principal (${principalSupervisorName})` : `Surveillant Secondaire (${secondarySupervisorName})`} !`)
    } catch {
      toast.error('La signature n’a pas été enregistrée. Réessayez avant de clôturer le PV.')
    }
  }

  // Lock PV
  const handleLockPV = async () => {
    if (!signatureDataUrl) {
      toast.error('Veuillez signer le PV avant de le clôturer.')
      setShowSignatureModal(true)
      return
    }
    const hasCopiesMismatch = customCopiesCount !== '' && Number(customCopiesCount) !== totalAttendedWithCopies
    if (hasCopiesMismatch && copiesDiscrepancyReason.trim().length < 10) {
      toast.error(`Écart détecté (${finalCopiesCount} copies pour ${totalAttendedWithCopies} présents) : précisez un motif d'au moins 10 caractères avant de sceller le PV.`)
      return
    }
    const toastId = toast.loading('🔒 Clôture et scellement cryptographique du PV d\'Examen...')
    try {
      const payload: Record<string, any> = {
        supervisor_name: adminSupervisorName,
        signature_data: signatureDataUrl,
      }
      if (customCopiesCount !== '') {
        payload.copies_collected = finalCopiesCount
        payload.copies_discrepancy_reason = copiesDiscrepancyReason.trim() || undefined
      }
      const res = await api.post(`/exams/${id}/pv/lock`, payload, { suppressToast: true } as any)
      const seal = res.data?.seal
      if (!seal) throw new Error('Scellé serveur absent')
      setPvLockSeal(seal)
      setIsPvLocked(true)
      toast.success('🔒 PV d\'Examen scellé et verrouillé définitivement dans la BDD !', { id: toastId })
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Clôture refusée. Le PV reste ouvert.', { id: toastId })
    }
  }


  // Filtered Candidates
  const filteredCandidates = candidates.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) || c.cne.toLowerCase().includes(searchQuery.toLowerCase())
    if (statusFilter === 'all') return matchesSearch
    if (statusFilter === 'present') return matchesSearch && c.status === 'present'
    if (statusFilter === 'absent') return matchesSearch && c.status === 'absent'
    if (statusFilter === 'late') return matchesSearch && c.status === 'late'
    if (statusFilter === 'fraud') return matchesSearch && c.has_fraud
    return matchesSearch
  })

  // Real KPI Calculations
  const examObj = detailsData?.exam
  const totalCount = candidates.length
  const absentCount = candidates.filter(c => c.status === 'absent').length
  const presentCount = candidates.filter(c => c.status === 'present').length
  const lateCount = candidates.filter(c => c.status === 'late').length
  const fraudCount = candidates.filter(c => c.has_fraud).length || incidentsList.length
  const totalAttendedWithCopies = presentCount + lateCount
  const presenceRate = totalCount > 0 ? Math.round((totalAttendedWithCopies / totalCount) * 100) : 0
  const finalCopiesCount = customCopiesCount !== '' ? Number(customCopiesCount) : totalAttendedWithCopies

  // Trigger Print Only A4 PV Document
  const handlePrintOfficialPV = async () => {
    const apiUrl = api.defaults.baseURL || '/api'

    openAuthenticatedUrl(`${apiUrl}/exams/${id}/pv-pdf`)
  }

  // Trigger Download Incident & Fraud Report PDF
  const handleDownloadFraudReport = async () => {
    const apiUrl = api.defaults.baseURL || '/api'

    openAuthenticatedUrl(`${apiUrl}/exams/${id}/pv-pdf?mode=incident`)
  }

  return (
    <>
      {/* 🖨️ STRICT A4 PRINTABLE DOCUMENT CSS RULES */}
      <style>{`
        @media print {
          body {
            background: white !important;
            color: black !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .no-print, header, sidebar, nav, button, .print\\:hidden, #root > div > header, #root > div > aside {
            display: none !important;
          }
          #official-pv-printable {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 10mm 15mm !important;
            background: white !important;
            color: black !important;
            font-family: Arial, sans-serif !important;
          }
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
        }
      `}</style>

      {/* WEB APPLICATION DASHBOARD CONTAINER (HIDDEN WHEN PRINTING) */}
      <div className="space-y-6 max-w-7xl mx-auto p-6 pb-24 animate-in fade-in print:hidden">

        {/* Back Navigation Bar */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(isProfessorView ? '/professor/proctoring' : '/admin/exams')}
            className="px-4 py-2.5 bg-card hover:bg-muted/50 dark:hover:bg-slate-800 text-foreground dark:text-white border border-border rounded-2xl text-xs font-bold transition-all shadow-xs hover:shadow-md flex items-center gap-2 cursor-pointer group"
          >
            <ArrowLeft className="w-4 h-4 text-[#1a3673] dark:text-sky-400 group-hover:-translate-x-1 transition-transform" />
            {isProfessorView ? 'Retour à Mes Convocations de Surveillance' : 'Retour à la Gestion des Examens'}
          </button>
        </div>

        {/* Top Banner Header */}
        <div className="relative overflow-hidden text-white p-8 space-y-6 erp-page-banner">
          
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => navigate(isProfessorView ? '/professor/proctoring' : '/admin/exams')}
                className="w-14 h-14 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md flex items-center justify-center text-white font-bold shadow-lg shrink-0 transition-all cursor-pointer group"
                title="Retour"
              >
                <ArrowLeft className="w-7 h-7 text-white group-hover:-translate-x-1 transition-transform" />
              </button>
              <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center text-amber-400 font-bold shadow-lg shrink-0">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5",
                    isOnline ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30" : "bg-amber-500/20 text-amber-300 border border-amber-400/30 animate-pulse"
                  )}>
                    <span className={cn("w-2 h-2 rounded-full", isOnline ? "bg-emerald-400 animate-pulse" : "bg-amber-400")} />
                    {isOnline ? '🟢 Mode PWA En Ligne (BDD Sync)' : `🟡 Mode PWA Hors-Ligne (${offlineQueueCount} en attente)`}
                  </span>
                  {isPvLocked && (
                    <span className="px-3 py-1 bg-red-500 text-white rounded-full text-[10px] font-bold uppercase tracking-widest animate-pulse">
                      🔒 PV Scellé (SHA-256)
                    </span>
                  )}
                </div>

                <h1 className="mt-1 erp-page-title">
                  Hub de Surveillance d'Examen & Émargement Officiel
                </h1>
                <p className="text-xs text-blue-100/80 mt-0.5">
                  Module : <strong>{examObj?.module?.name || '—'}</strong> • Filière : <strong>{examObj?.module?.filiere?.name || '—'}</strong> • Salle : <strong>{examObj?.room?.name || '—'}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSoundEnabled(v => !v)}
                className={cn("px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border backdrop-blur-md", soundEnabled ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/30" : "bg-white/10 text-white/60 border-white/20")}
                title="Activer/Désactiver le signal sonore lors du check-in"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-white/50" />}
                {soundEnabled ? 'Bip : ON' : 'Bip : OFF'}
              </button>

              <button
                type="button"
                onClick={() => setShowQrScanModal(true)}
                className="px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-lg hover:scale-105 transition-all flex items-center gap-2"
              >
                <Camera className="w-4 h-4 text-emerald-100" /> Scanner QR Caméra
              </button>

              <button
                type="button"
                onClick={() => setShowPvPreviewModal(true)}
                className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-xs font-bold transition-all flex items-center gap-2 backdrop-blur-md"
              >
                <FileCheck className="w-4 h-4 text-sky-300" /> Aperçu PV PDF
              </button>

              <button
                type="button"
                onClick={handleDownloadRoomKit}
                className="px-4 py-2.5 bg-gradient-to-r from-[#0B1F3F] to-[#133A72] hover:opacity-90 text-white border border-amber-400/40 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
                title="Kit Salle ZIP 1-Clic (Affiche + Émargement + PV + Fiche Surveillants)"
              >
                <Package className="w-4 h-4 text-[#DFA642]" /> Kit Salle (ZIP)
              </button>

              <button
                type="button"
                onClick={handlePrepareOfflineMode}
                className={cn(
                  "px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border",
                  offlineSnapshotAt
                    ? "bg-emerald-500/20 text-emerald-100 border-emerald-400/40"
                    : "bg-white/10 hover:bg-white/20 text-white border-white/20"
                )}
                title={offlineSnapshotAt ? `Cache hors-ligne prêt (${new Date(offlineSnapshotAt).toLocaleTimeString('fr-FR')})` : 'Pré-charger les candidats & tokens QR pour scanner sans Wi-Fi'}
              >
                <Zap className="w-4 h-4 text-emerald-300" /> {offlineSnapshotAt ? 'Hors-Ligne Prêt' : 'Pré-Vol Hors-Ligne'}
              </button>

              <button
                type="button"
                onClick={handlePrintOfficialPV}
                className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs uppercase tracking-wider shadow-lg transition-all flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Imprimer PV Officiel A4
              </button>

              <button
                type="button"
                onClick={handleDownloadFraudReport}
                className={cn(
                  "px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider shadow-lg transition-all flex items-center gap-2 cursor-pointer",
                  fraudCount > 0
                    ? "bg-rose-600 hover:bg-rose-700 text-white shadow-rose-900/40"
                    : "bg-white/10 hover:bg-white/20 text-white border border-white/20"
                )}
                title="Télécharger le Procès-Verbal de Constat de Fraude & d'Incident"
              >
                <AlertTriangle className="w-4 h-4 text-rose-200" />
                <span>PV de Fraude (PDF)</span>
                {fraudCount > 0 && (
                  <span className="px-1.5 py-0.5 bg-card text-rose-700 text-[10px] rounded-full font-bold">
                    {fraudCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setSigningSupervisorRole(isCurrentUserPrincipal ? 'principal' : 'secondary')
                  setShowSignatureModal(true)
                }}
                className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-xs font-bold transition-all flex items-center gap-2 backdrop-blur-md"
              >
                <FileText className="w-4 h-4" /> {(isCurrentUserPrincipal ? principalSignatureUrl : secondarySignatureUrl) ? '✓ Mon PV Signé' : '✍️ Signer le PV'}
              </button>

              <button
                type="button"
                onClick={handleLockPV}
                disabled={isPvLocked}
                className={cn(
                  "px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider shadow-lg transition-all flex items-center gap-2",
                  isPvLocked ? "bg-red-900 text-red-300 cursor-not-allowed" : "bg-gradient-to-r from-red-600 to-rose-700 text-white hover:scale-105"
                )}
              >
                <Lock className="w-4 h-4" /> {isPvLocked ? '🔒 PV Clôturé' : '🔒 Clôturer le PV'}
              </button>
            </div>
          </div>

        {/* Discrepancy Check Banner when collected copies !== attended count */}
        {!isPvLocked && customCopiesCount !== '' && Number(customCopiesCount) !== totalAttendedWithCopies && (
          <div role="alert" className="bg-amber-500/15 border-2 border-amber-400/60 rounded-2xl p-4 text-amber-100 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <AlertTriangle className="w-4 h-4" />
              <span>Contrôle Cohérence Copies : écart détecté ({finalCopiesCount} copies ramassées pour {totalAttendedWithCopies} présents/retards)</span>
            </div>
            <textarea
              rows={2}
              value={copiesDiscrepancyReason}
              onChange={(e) => setCopiesDiscrepancyReason(e.target.value)}
              placeholder="Motif obligatoire (10 caractères min.) — ex : 1 étudiant a rendu copie blanche / abandon en cours d'épreuve…"
              className="w-full rounded-xl border border-amber-400/50 bg-slate-950/60 px-3 py-2 text-xs text-white placeholder:text-amber-200/60"
            />
          </div>
        )}

        {/* Locked PV Permanent Alert Banner */}
        {isPvLocked && (
          <div className="bg-red-500/10 border-2 border-red-500/40 rounded-2xl p-5 text-red-700 dark:text-red-300 flex items-center justify-between gap-4 shadow-sm backdrop-blur-md">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-red-600 text-white font-bold flex items-center justify-center text-xl shrink-0 shadow-md animate-pulse">
                🔒
              </div>
              <div>
                <div className="font-bold text-sm uppercase tracking-wider text-red-800 dark:text-red-200">
                  Procès-Verbal Scellé & Verrouillé Définitivement (Immuable)
                </div>
                <div className="text-xs text-red-600 dark:text-red-300/80 mt-0.5">
                  Ce PV d'examen a été clos et signé. Aucune modification n'est désormais autorisée par la réglementation ENCG. Sceau : <span className="font-mono font-bold">{pvLockSeal || `SHA256:ENCG-FES-${id}-LOCKED`}</span>
                </div>
              </div>
            </div>
            <span className="px-3.5 py-1.5 bg-red-600 text-white text-[11px] font-bold rounded-xl uppercase tracking-widest shrink-0 shadow-xs">
              NON MODIFIABLE
            </span>
          </div>
        )}

        {/* Collaborative Dual Surveillance Live Sync Banner */}
        <div className="bg-gradient-to-r from-blue-900/40 via-indigo-900/30 to-[#1a3673]/40 border border-sky-400/30 backdrop-blur-md rounded-2xl p-4 text-white shadow-lg space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400" />
              <div className="font-bold text-xs uppercase tracking-wider text-sky-200">
                🤝 Session de Co-Surveillance Conjointe & Synchronisée en Temps Réel
              </div>
            </div>
            <span className="text-[10px] px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 rounded-full font-bold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              Synchronisation Live Active (Polling 2.5s)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {/* Surveillant Principal */}
            <div className="bg-white/10 dark:bg-slate-900/60 p-3 rounded-xl border border-white/15 flex items-center justify-between gap-3">
              <div>
                <span className="text-[9px] font-bold uppercase text-amber-300 tracking-wider block">
                  👑 Surveillant Principal (Responsable)
                </span>
                <strong className="text-white text-xs font-bold">{principalSupervisorName}</strong>
                {principalSupervisorEmail && <span className="text-[10px] text-blue-200/70 block">{principalSupervisorEmail}</span>}
              </div>
              <div className="text-right flex items-center gap-2">
                {principalSignatureUrl ? (
                  <div className="flex items-center gap-1.5">
                    {principalSignatureUrl.startsWith('data:image') && (
                      <img src={principalSignatureUrl} alt={`Signature ${principalSupervisorName}`} className="h-6 max-w-[65px] bg-card rounded px-1 border border-white/20 object-contain" />
                    )}
                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 rounded-lg text-[9px] font-bold uppercase inline-block">
                      ✓ Signé ({principalSupervisorName.split(' ')[0]})
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSigningSupervisorRole('principal')
                      setShowSignatureModal(true)
                    }}
                    className="px-2.5 py-1 bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold rounded-lg text-[9px] uppercase tracking-wider cursor-pointer shadow-xs transition-all"
                  >
                    ✍️ Signer ({principalSupervisorName.split(' ')[0]})
                  </button>
                )}
                {!isPvLocked && principalSurv?.id && (
                  <button
                    type="button"
                    onClick={() => void openReplacementModal(principalSurv, 'Surveillant Principal', principalSupervisorName)}
                    className="px-2 py-1 bg-white/15 hover:bg-white/25 text-white font-bold rounded-lg text-[9px] uppercase tracking-wider cursor-pointer transition-all"
                    title="Remplacement d'urgence (Jour J)"
                  >
                    🔄 Remplacer
                  </button>
                )}
              </div>
            </div>

            {/* Surveillant Secondaire */}
            <div className="bg-white/10 dark:bg-slate-900/60 p-3 rounded-xl border border-white/15 flex items-center justify-between gap-3">
              <div>
                <span className="text-[9px] font-bold uppercase text-sky-300 tracking-wider block">
                  🧑‍🏫 Surveillant Secondaire (Salle)
                </span>
                <strong className="text-white text-xs font-bold">{secondarySupervisorName}</strong>
                {secondarySupervisorEmail && <span className="text-[10px] text-blue-200/70 block">{secondarySupervisorEmail}</span>}
              </div>
              <div className="text-right flex items-center gap-2">
                {secondarySignatureUrl ? (
                  <div className="flex items-center gap-1.5">
                    {secondarySignatureUrl.startsWith('data:image') && (
                      <img src={secondarySignatureUrl} alt={`Signature ${secondarySupervisorName}`} className="h-6 max-w-[65px] bg-card rounded px-1 border border-white/20 object-contain" />
                    )}
                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 rounded-lg text-[9px] font-bold uppercase inline-block">
                      ✓ Signé ({secondarySupervisorName.split(' ')[0]})
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSigningSupervisorRole('secondary')
                      setShowSignatureModal(true)
                    }}
                    className="px-2.5 py-1 bg-sky-400 hover:bg-sky-500 text-slate-950 font-bold rounded-lg text-[9px] uppercase tracking-wider cursor-pointer shadow-xs transition-all"
                  >
                    ✍️ Signer ({secondarySupervisorName.split(' ')[0]})
                  </button>
                )}
                {!isPvLocked && secondarySurv?.id && (
                  <button
                    type="button"
                    onClick={() => void openReplacementModal(secondarySurv, 'Surveillant Secondaire', secondarySupervisorName)}
                    className="px-2 py-1 bg-white/15 hover:bg-white/25 text-white font-bold rounded-lg text-[9px] uppercase tracking-wider cursor-pointer transition-all"
                    title="Remplacement d'urgence (Jour J)"
                  >
                    🔄 Remplacer
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="text-[10px] text-blue-100/75 bg-black/20 p-2 rounded-xl flex items-center gap-2">
            <span className="text-amber-300 text-xs">⚡</span>
            <span>
              <strong>Flux Collaboratif Anti-Doublon :</strong> Toutes les saisies (pointage des présences, retards, déclaration de fraude) sont partagées instantanément. Un seul surveillant effectue l'appel, le second surveillant contrôle et signe directement le PV.
            </span>
          </div>
        </div>

        {/* Admin Takeover & Copies Count Banner */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 font-bold flex items-center justify-center shrink-0 shadow-md">
                  🛡️
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Responsable de Surveillance</div>
                  <div className="text-[11px] text-blue-100/70">Nom affiché sur le PV officiel imprimable.</div>
                </div>
              </div>
              <input
                type="text"
                value={adminSupervisorName}
                onChange={e => setAdminSupervisorName(e.target.value)}
                disabled={isPvLocked}
                className="w-48 px-3 py-1.5 bg-white/20 border border-white/30 text-xs font-bold text-white placeholder-blue-200 outline-none focus:ring-2 focus:ring-amber-400 rounded-[var(--control-radius)]"
              />
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-400 text-slate-950 font-bold flex items-center justify-center shrink-0 shadow-md">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Copies Rendues & Scellées</div>
                  <div className="text-[11px] text-blue-100/70">Inscrit sur l'enveloppe d'examen officiellement.</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  placeholder={totalAttendedWithCopies.toString()}
                  value={customCopiesCount}
                  onChange={e => setCustomCopiesCount(e.target.value !== '' ? Number(e.target.value) : '')}
                  disabled={isPvLocked}
                  className="w-20 px-3 py-1.5 bg-white/20 border border-white/30 text-xs font-bold text-white text-center outline-none focus:ring-2 focus:ring-teal-300 rounded-[var(--control-radius)]"
                />
                <span className="text-xs font-bold text-teal-200">Copies</span>
              </div>
            </div>
          </div>
        </div>

        {/* ⚡ SAISIE RAPIDE & BATCH OPERATIONS TOOLBAR */}
        <div className="bg-card border border-border p-4 rounded-2xl shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-amber-500 animate-bounce" /> Saisie Rapide (1-Clic) :
            </span>
            <Button
              onClick={handleMarkAllPresent}
              disabled={isPvLocked}
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold px-4 shadow-md flex items-center gap-1.5"
            >
              <CheckSquare className="w-4 h-4" /> Tout Marquer PRÉSENT
            </Button>

            <Button
              onClick={handleResetAllAbsent}
              disabled={isPvLocked}
              variant="outline"
              className="border-slate-300 dark:border-border text-muted-foreground rounded-xl text-xs font-bold flex items-center gap-1.5"
            >
              <UserX className="w-4 h-4 text-red-500" /> Tout Réinitialiser (Absent)
            </Button>
          </div>

          {/* View Switcher: List vs Room Grid */}
          <div className="flex items-center gap-2 bg-muted dark:bg-card p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5",
                viewMode === 'list' ? "bg-card text-foreground dark:text-white shadow-xs" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <List className="w-4 h-4" /> Vue Tableau Liste
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5",
                viewMode === 'grid' ? "bg-card text-[#1a3673] dark:text-white shadow-xs" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Grid className="w-4 h-4 text-primary" /> 🗺️ Plan de Salle (Grille)
            </button>
          </div>
        </div>

        {/* KPI Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-card border border-border p-5 rounded-2xl shadow-sm">
            <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Effectif Attendu</span>
            <div className="text-2xl font-bold text-foreground dark:text-white mt-1">
              {totalCount} <span className="text-xs font-bold text-slate-400">Étudiants</span>
            </div>
          </div>

          <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 p-5 rounded-2xl shadow-sm">
            <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 tracking-wider">Présents</span>
            <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
              {presentCount} <span className="text-xs font-bold text-emerald-600/70">({presenceRate}%)</span>
            </div>
          </div>

          <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 p-5 rounded-2xl shadow-sm">
            <span className="text-[10px] font-bold uppercase text-red-600 dark:text-red-400 tracking-wider">Absents</span>
            <div className="text-2xl font-bold text-red-700 dark:text-red-300 mt-1">
              {absentCount} <span className="text-xs font-bold text-red-600/70">Étudiants</span>
            </div>
          </div>

          <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 p-5 rounded-2xl shadow-sm">
            <span className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400 tracking-wider">Retards</span>
            <div className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1">
              {lateCount} <span className="text-xs font-bold text-amber-600/70">Étudiants</span>
            </div>
          </div>

          <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800 p-5 rounded-2xl shadow-sm">
            <span className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400 tracking-wider">Incidents / Fraudes</span>
            <div className="text-2xl font-bold text-rose-700 dark:text-rose-300 mt-1">
              {fraudCount} <span className="text-xs font-bold text-rose-600/70">Signalés</span>
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-6">

          {/* Toolbar & Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Rechercher par nom ou CNE/Apogée..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-muted/50 dark:bg-card border border-border text-xs font-medium text-foreground dark:text-white outline-none focus:ring-2 focus:ring-[#1a3673] rounded-[var(--control-radius)]"
              />
            </div>

            <div className="flex items-center gap-2">
              {[
                { id: 'all', label: 'Tous' },
                { id: 'present', label: 'Présents' },
                { id: 'absent', label: 'Absents' },
                { id: 'late', label: 'Retards' },
                { id: 'fraud', label: 'Incidents 🚨' },
              ].map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id as any)}
                  className={cn(
                    "px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer",
                    statusFilter === f.id
                      ? "bg-[#1a3673] text-white shadow-md"
                      : "bg-muted dark:bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* VIEW 1: TABLE LIST MODE */}
          {viewMode === 'list' && (
            <div className="overflow-x-auto">
              {isLoadingDetails && candidates.length === 0 ? (
                <div className="flex justify-center items-center py-12 text-slate-400 text-xs font-bold">
                  <Spinner className="w-6 h-6 mr-2 text-[#1a3673]" /> Chargement des données de la base de données...
                </div>
              ) : (
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-muted/50 dark:bg-slate-800/60 text-muted-foreground uppercase tracking-wider font-bold text-[10px]">
                      <th className="p-3 w-14 text-center">N° Place</th>
                      <th className="p-3">CNE / Apogée</th>
                      <th className="p-3">Nom & Prénom</th>
                      <th className="p-3 text-center">Statut Présence</th>
                      <th className="p-3 text-center">Heure Check-in</th>
                      <th className="p-3 text-center">Incident / Fraude</th>
                      <th className="p-3 text-right">Actions Émargement (BDD)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredCandidates.map((student) => (
                      <tr key={student.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="p-3 text-center font-bold text-foreground dark:text-white bg-slate-50/80 dark:bg-slate-800/50 rounded-l-xl">
                          {student.seat_number}
                        </td>
                        <td className="p-3 font-mono font-medium text-muted-foreground">
                          {student.cne}
                        </td>
                        <td className="p-3 font-bold text-foreground dark:text-white">
                          {student.name}
                        </td>
                        <td className="p-3 text-center">
                          <span className={cn(
                            "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 shadow-xs",
                            student.has_fraud
                              ? "bg-rose-600 text-white font-bold shadow-sm animate-pulse"
                              : (student.status === 'present' && "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300")
                                || (student.status === 'absent' && "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300")
                                || (student.status === 'late' && "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300")
                          )}>
                            {student.has_fraud ? <ShieldAlert className="w-3.5 h-3.5 text-white" /> : student.status === 'present' ? <CheckCircle2 className="w-3 h-3" /> : student.status === 'absent' ? <XCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                            {student.has_fraud ? '🚨 FRAUDE' : student.status === 'unrecorded' ? 'À POINTER' : student.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="p-3 text-center font-mono text-muted-foreground">
                          {student.checkin_time || '—'}
                        </td>
                        <td className="p-3 text-center">
                          {student.has_fraud ? (
                            <span className="px-2.5 py-1 bg-rose-100 text-rose-800 font-bold rounded-lg text-[10px] flex items-center justify-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-rose-600" /> Incident Signalé
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(student, 'present')}
                              disabled={isPvLocked}
                              className={cn(
                                "px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer",
                                student.status === 'present' && !student.has_fraud ? "bg-emerald-600 text-white" : "bg-muted hover:bg-emerald-100 text-slate-700"
                              )}
                            >
                              Présent
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(student, 'absent')}
                              disabled={isPvLocked}
                              className={cn(
                                "px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer",
                                student.status === 'absent' && !student.has_fraud ? "bg-red-600 text-white" : "bg-muted hover:bg-red-100 text-slate-700"
                              )}
                            >
                              Absent
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(student, 'late')}
                              disabled={isPvLocked}
                              className={cn(
                                "px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer",
                                student.status === 'late' && !student.has_fraud ? "bg-amber-600 text-white" : "bg-muted hover:bg-amber-100 text-slate-700"
                              )}
                            >
                              Retard
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenFraudModal(student)}
                              disabled={isPvLocked}
                              className={cn(
                                "px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer",
                                student.has_fraud
                                  ? "bg-rose-600 text-white shadow-md font-bold"
                                  : "bg-rose-50 hover:bg-rose-100 text-rose-700"
                              )}
                              title="Signaler un incident de fraude"
                            >
                              🚨 Fraude
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* VIEW 2: INTERACTIVE ROOM SEATING GRID MODE */}
          {viewMode === 'grid' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
                <span>🗺️ Représentation graphique de la salle d'examen ({examObj?.room?.name || 'Salle'}) — Cliquez sur une table pour changer le statut :</span>
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1 text-emerald-600 font-bold"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Présent</span>
                  <span className="flex items-center gap-1 text-red-600 font-bold"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Absent</span>
                  <span className="flex items-center gap-1 text-amber-600 font-bold"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Retard</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                {filteredCandidates.map((student) => (
                  <div
                    key={student.id}
                    onClick={() => {
                      if (isPvLocked) return
                      const nextStatus = student.status === 'absent' ? 'present' : (student.status === 'present' ? 'late' : 'absent')
                      handleToggleStatus(student, nextStatus)
                    }}
                    className={cn(
                      "p-3.5 rounded-2xl border-2 transition-all cursor-pointer space-y-2 select-none relative overflow-hidden group hover:scale-105 shadow-xs",
                      student.status === 'present' && "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-800",
                      student.status === 'absent' && "bg-red-50/80 dark:bg-red-950/30 border-red-300 dark:border-red-800/80",
                      student.status === 'late' && "bg-amber-50/80 dark:bg-amber-950/30 border-amber-400 dark:border-amber-800",
                      student.has_fraud && "ring-2 ring-rose-500"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 bg-white/80 dark:bg-card text-foreground dark:text-white rounded-md text-[10px] font-bold border border-border">
                        {student.seat_number}
                      </span>
                      <span className={cn(
                        "w-2.5 h-2.5 rounded-full",
                        student.has_fraud ? "bg-rose-600 animate-ping" :
                        student.status === 'present' ? "bg-emerald-500" :
                        student.status === 'absent' ? "bg-red-500" : "bg-amber-500"
                      )} />
                    </div>

                    <div>
                      <div className="font-bold text-xs text-foreground dark:text-white truncate" title={student.name}>
                        {student.name}
                      </div>
                      <div className="text-[10px] font-mono text-muted-foreground truncate">
                        {student.cne}
                      </div>
                    </div>

                    <div className="pt-1 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[9px] font-bold">
                      <span className={cn(
                        student.has_fraud ? "text-rose-600 dark:text-rose-400 font-bold" :
                        student.status === 'present' ? "text-emerald-700 dark:text-emerald-300" :
                        student.status === 'absent' ? "text-red-700 dark:text-red-300" : "text-amber-700 dark:text-amber-300"
                      )}>
                        {student.has_fraud ? '🚨 FRAUDE' : student.status === 'unrecorded' ? 'À POINTER' : student.status.toUpperCase()}
                      </span>
                      {student.checkin_time && (
                        <span className="font-mono text-slate-400">{student.checkin_time}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Reported Incidents Summary Box */}
        {incidentsList.length > 0 && (
          <div className="bg-rose-50/50 dark:bg-rose-950/20 border-2 border-rose-200 dark:border-rose-800/60 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-rose-900 dark:text-rose-200 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-600" />
                Registre Officiel des Incidents & Cas de Fraude ({incidentsList.length})
              </h3>
              <span className="text-xs text-rose-600 font-bold">Inscrit au PV Officiel d'Examen</span>
            </div>

            <div className="space-y-3">
              {incidentsList.map((inc) => (
                <div key={inc.id} className="p-4 bg-card border border-rose-200 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-foreground dark:text-white">{inc.student_name}</span>
                      <span className="font-mono text-muted-foreground">({inc.cne})</span>
                      <span className="px-2 py-0.5 bg-rose-100 text-rose-800 font-bold rounded text-[9px] uppercase">
                        {inc.type}
                      </span>
                    </div>
                    <div className="text-muted-foreground dark:text-foreground font-medium">{inc.description}</div>
                    {inc.confiscated_items && (
                      <div className="text-rose-700 font-bold text-[11px]">📦 Objets confisqués : {inc.confiscated_items}</div>
                    )}
                  </div>
                  <div className="text-right text-slate-400 font-mono text-[10px]">
                    Signalé à {inc.timestamp}<br />
                    Par : {inc.reported_by}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dual Signatures Official Status Banner */}
        {(principalSignatureUrl || secondarySignatureUrl) && (
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border pb-3 gap-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/5 text-primary dark:bg-indigo-950 dark:text-indigo-300 flex items-center justify-center font-bold">
                  ✍️
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground dark:text-white uppercase tracking-wider">
                    Signatures Officielles d'Émargement du Procès-Verbal
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Attestation officielle de conformité du déroulement de l'épreuve
                  </p>
                </div>
              </div>
              <div>
                <span className={cn(
                  "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border inline-flex items-center gap-1.5",
                  (principalSignatureUrl && secondarySignatureUrl)
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                    : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                )}>
                  {(principalSignatureUrl && secondarySignatureUrl) ? (
                    <>✓ PV Bi-Signé Conjointement (100% Conforme)</>
                  ) : (
                    <>⏳ Signature Partielle (1/2 Enregistrée)</>
                  )}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Carte Surveillant Principal */}
              <div className={cn(
                "p-4 rounded-2xl border transition-all flex items-center justify-between gap-4",
                principalSignatureUrl 
                  ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60" 
                  : "bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/60"
              )}>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-800 dark:text-amber-300">
                      👑 Surveillant Principal
                    </span>
                    {principalSignatureUrl ? (
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Signé & Scellé
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> En attente de signature
                      </span>
                    )}
                  </div>
                  <div className="font-bold text-sm text-foreground dark:text-white">
                    {principalSupervisorName}
                  </div>
                  <div className="text-[10px] text-muted-foreground font-mono">
                    {principalSupervisorEmail || 'Responsable d\'épreuve'}
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  {principalSignatureUrl ? (
                    <div className="bg-card p-2 rounded-xl border border-emerald-300 shadow-xs">
                      {principalSignatureUrl.startsWith('data:image') ? (
                        <img src={principalSignatureUrl} alt={`Signature ${principalSupervisorName}`} className="h-10 max-w-[130px] object-contain" />
                      ) : (
                        <span className="text-[10px] font-mono font-bold text-emerald-700">✓ Sceau Numérique</span>
                      )}
                    </div>
                  ) : isCurrentUserPrincipal ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSigningSupervisorRole('principal')
                        setShowSignatureModal(true)
                      }}
                      className="px-3.5 py-2 bg-[#1a3673] hover:bg-[#1a387e] text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-all cursor-pointer"
                    >
                      ✍️ Signer mon PV
                    </button>
                  ) : (
                    <span className="text-xs text-amber-600 font-bold italic">En attente</span>
                  )}
                </div>
              </div>

              {/* Carte Surveillant Secondaire */}
              <div className={cn(
                "p-4 rounded-2xl border transition-all flex items-center justify-between gap-4",
                secondarySignatureUrl 
                  ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60" 
                  : "bg-muted/50 dark:bg-slate-800/40 border-border"
              )}>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-md bg-sky-400/20 text-sky-800 dark:text-sky-300">
                      🧑‍🏫 Surveillant Secondaire
                    </span>
                    {secondarySignatureUrl ? (
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Signé & Scellé
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> En attente de signature
                      </span>
                    )}
                  </div>
                  <div className="font-bold text-sm text-foreground dark:text-white">
                    {secondarySupervisorName}
                  </div>
                  <div className="text-[10px] text-muted-foreground font-mono">
                    {secondarySupervisorEmail || 'Surveillant adjoint'}
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  {secondarySignatureUrl ? (
                    <div className="bg-card p-2 rounded-xl border border-emerald-300 shadow-xs">
                      {secondarySignatureUrl.startsWith('data:image') ? (
                        <img src={secondarySignatureUrl} alt={`Signature ${secondarySupervisorName}`} className="h-10 max-w-[130px] object-contain" />
                      ) : (
                        <span className="text-[10px] font-mono font-bold text-emerald-700">✓ Sceau Numérique</span>
                      )}
                    </div>
                  ) : !isCurrentUserPrincipal ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSigningSupervisorRole('secondary')
                        setShowSignatureModal(true)
                      }}
                      className="px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-all cursor-pointer"
                    >
                      ✍️ Signer mon PV
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400 font-bold italic">En attente</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 📷 CAMERA LIVE QR SCANNER MODAL */}
        {showQrScanModal && (
          <div className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-bold">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground dark:text-white">Scan Caméra QR Convocation</h3>
                    <p className="text-xs text-muted-foreground">Scanner le QR Code de la convocation de l'étudiant</p>
                  </div>
                </div>
                <button onClick={() => setShowQrScanModal(false)} className="p-1 text-slate-400 hover:text-muted-foreground">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Camera Viewport Simulation */}
              <div className="relative aspect-video bg-slate-950 rounded-2xl overflow-hidden flex flex-col items-center justify-center text-white border-2 border-emerald-500/50 shadow-inner">
                <div className="absolute inset-8 border-2 border-dashed border-emerald-400/80 rounded-xl animate-pulse flex items-center justify-center">
                  <QrCode className="w-16 h-16 text-emerald-400/50" />
                </div>
                <span className="relative z-10 text-xs font-mono bg-black/60 px-3 py-1 rounded-full text-emerald-300">
                  📷 Caméra Active — Visez le QR Code
                </span>
              </div>

              {/* Manual Code / Barcode Input */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Ou Saisissez le Code / CNE Manuellement</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="ex: N134059281 ou A-01"
                    value={scannedQrToken}
                    onChange={e => setScannedQrToken(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleProcessScanCode()}
                    className="flex-1 px-3 py-2.5 bg-muted/50 dark:bg-card border border-border text-xs font-bold text-foreground dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 rounded-[var(--control-radius)]"
                  />
                  <Button onClick={handleProcessScanCode} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold">
                    Valider
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 📜 PRINTABLE OFFICIAL EXAM PV PREVIEW MODAL */}
        {showPvPreviewModal && (
          <div className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in overflow-y-auto">
            <div className="bg-card border border-border rounded-2xl p-8 max-w-3xl w-full shadow-sm space-y-6 my-8">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <h3 className="text-lg font-bold text-foreground dark:text-white">Aperçu du Procès-Verbal d'Examen Officiel</h3>
                <button onClick={() => setShowPvPreviewModal(false)} className="p-2 text-slate-400 hover:text-muted-foreground rounded-xl">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Official Document Preview Area */}
              <div className="bg-muted/50 dark:bg-background p-6 rounded-2xl border border-border space-y-4 text-xs font-sans max-h-[75vh] overflow-y-auto">
                {/* Header ENCG */}
                <div className="flex items-center justify-between border-b-2 border-[#1a3673] pb-4 bg-card p-4 rounded-2xl">
                  <div className="flex items-center gap-3">
                    <img src="/logo-encg.png" alt="Logo ENCG Fès" className="h-12 w-auto object-contain" />
                    <div>
                      <h2 className="font-bold text-[#1a3673] dark:text-sky-400 text-xs md:text-sm uppercase tracking-wide">
                        UNIVERSITÉ SIDI MOHAMED BEN ABDELLAH — ENCG FÈS
                      </h2>
                      <h3 className="font-bold text-foreground dark:text-white text-xs">
                        PROCÈS-VERBAL OFFICIEL DE DÉROULEMENT D'ÉPREUVE
                      </h3>
                      <p className="text-[10px] text-muted-foreground font-medium">
                        Année Universitaire 2026/2027 • Session Ordinaire (Automne)
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 bg-[#1a3673] text-white text-[10px] font-bold rounded-lg uppercase tracking-wider shrink-0 shadow-xs">
                    PV OFFICIEL CERTIFIÉ
                  </span>
                </div>

                {/* Exam Metadata Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 text-[11px] bg-card p-4 rounded-2xl border border-border">
                  <div>
                    <span className="text-slate-400 uppercase text-[9px] font-bold block">Module</span>
                    <strong className="text-foreground dark:text-white">{examObj?.module?.name || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase text-[9px] font-bold block">Date & Horaire</span>
                    <strong className="text-foreground dark:text-white">
                      {examObj?.exam_date ? new Date(examObj.exam_date).toLocaleDateString('fr-FR') : '—'}
                      {examObj?.start_time ? ` • ${examObj.start_time.slice(0, 5)}` : ''} ({examObj?.duration_minutes || 120} min)
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase text-[9px] font-bold block">Filière / Niveau</span>
                    <strong className="text-foreground dark:text-white">
                      {examObj?.module?.filiere?.name || '—'}
                      {examObj?.module?.semester_number ? ` • S${examObj.module.semester_number}` : ''}
                      {examObj?.group?.name ? ` (${examObj.group.name})` : ''}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase text-[9px] font-bold block">Lieu de l'Épreuve</span>
                    <strong className="text-[#1a3673] dark:text-sky-400">{examObj?.room?.name || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase text-[9px] font-bold block">Surveillant Responsable</span>
                    <strong className="text-foreground dark:text-white">{principalSupervisorName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase text-[9px] font-bold block">Copies Rendues & Scellées</span>
                    <strong className="text-emerald-600 dark:text-emerald-400 font-bold">{finalCopiesCount} Copies</strong>
                  </div>
                </div>

                {/* Attendance Summary KPIs */}
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="bg-primary/5 dark:bg-blue-950/40 p-2.5 rounded-xl border border-primary/20 dark:border-primary">
                    <div className="text-[10px] font-bold text-primary dark:text-blue-300 uppercase">Inscrits</div>
                    <div className="text-lg font-bold text-primary dark:text-blue-200">{totalCount}</div>
                  </div>
                  <div className="bg-emerald-50 dark:bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900">
                    <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase">Présents</div>
                    <div className="text-lg font-bold text-emerald-900 dark:text-emerald-200">{presentCount}</div>
                  </div>
                  <div className="bg-red-50 dark:bg-red-950/40 p-2.5 rounded-xl border border-red-200 dark:border-red-900">
                    <div className="text-[10px] font-bold text-red-700 dark:text-red-300 uppercase">Absents</div>
                    <div className="text-lg font-bold text-red-900 dark:text-red-200">{absentCount}</div>
                  </div>
                  <div className="bg-amber-50 dark:bg-amber-950/40 p-2.5 rounded-xl border border-amber-200 dark:border-amber-900">
                    <div className="text-[10px] font-bold text-amber-700 dark:text-amber-300 uppercase">Retards / Fraudes</div>
                    <div className="text-lg font-bold text-amber-900 dark:text-amber-200">{lateCount + fraudCount}</div>
                  </div>
                </div>

                {/* Compact Candidates Table */}
                <div className="bg-card rounded-2xl border border-border overflow-hidden">
                  <div className="px-3.5 py-2 bg-muted dark:bg-card border-b border-border flex justify-between items-center">
                    <span className="font-bold text-[11px] text-foreground dark:text-white uppercase tracking-wider">
                      📋 Registre d'Émargement des Candidats ({candidates.length} Étudiants)
                    </span>
                    <span className="text-[10px] text-muted-foreground font-medium">{examObj?.room?.name || 'Salle'}</span>
                  </div>
                  <div className="max-h-56 overflow-y-auto">
                    <table className="w-full text-left text-[10px] border-collapse">
                      <thead className="bg-muted/50 dark:bg-slate-800/60 text-muted-foreground sticky top-0">
                        <tr>
                          <th className="p-2 text-center w-14">Place</th>
                          <th className="p-2">CNE</th>
                          <th className="p-2">Nom & Prénom</th>
                          <th className="p-2 text-center">Émargement</th>
                          <th className="p-2 text-center">Heure</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {candidates.map((c) => (
                          <tr key={c.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                            <td className="p-2 text-center font-bold text-slate-700 dark:text-foreground">{c.seat_number}</td>
                            <td className="p-2 font-mono text-muted-foreground">{c.cne}</td>
                            <td className="p-2 font-bold text-foreground dark:text-white">{c.name}</td>
                            <td className="p-2 text-center">
                              {c.has_fraud ? (
                                <span className="px-2 py-0.5 bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 rounded font-bold text-[9px]">🚨 FRAUDE</span>
                              ) : c.status === 'present' ? (
                                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 rounded font-bold text-[9px]">✓ PRÉSENT</span>
                              ) : c.status === 'late' ? (
                                <span className="px-2 py-0.5 bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 rounded font-bold text-[9px]">⏱️ RETARD</span>
                              ) : (
                                <span className="px-2 py-0.5 bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 rounded font-bold text-[9px]">✗ ABSENT</span>
                              )}
                            </td>
                            <td className="p-2 text-center font-mono text-slate-400">{c.checkin_time || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Incidents Registre */}
                {incidentsList.length > 0 && (
                  <div className="space-y-1.5 p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-2xl">
                    <div className="font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5 text-xs">
                      <AlertTriangle className="w-4 h-4 text-rose-600" /> Registre Officiel des Incidents & Cas de Fraude ({incidentsList.length}) :
                    </div>
                    {incidentsList.map(i => (
                      <div key={i.id} className="p-2 bg-card text-rose-900 dark:text-rose-200 rounded-xl text-[10px] border border-rose-100 dark:border-rose-900 flex justify-between items-center">
                        <div>
                          <strong>{i.student_name} ({i.cne})</strong> — {i.description}
                          {i.confiscated_items && <span className="text-muted-foreground block">Objets saisis : {i.confiscated_items}</span>}
                        </div>
                        <span className="font-bold text-rose-600 uppercase text-[9px]">Note 0.00/20</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Dual Official Signatures & Verification Seal */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                  {/* Surveillant Principal */}
                  <div className="p-3.5 rounded-2xl bg-card border border-border text-center space-y-1.5">
                    <div className="text-[10px] font-bold uppercase text-[#1a3673] dark:text-sky-400">
                      Surveillant Principal (Responsable)
                    </div>
                    <div className="font-bold text-xs text-foreground dark:text-white">
                      {principalSupervisorName}
                    </div>
                    {principalSignatureUrl ? (
                      principalSignatureUrl === 'DIGITAL_CERTIFIED_STAMP_ENCG' ? (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-full text-[9px] font-bold">
                            ✓ SIGNÉ & CERTIFIÉ ÉLECTRONIQUEMENT
                          </span>
                          <div className="text-[9px] text-slate-400 font-mono">
                            {detailsData?.exam?.locked_at ? `Horodaté le ${new Date(detailsData.exam.locked_at).toLocaleString('fr-FR')}` : 'Horodaté lors de la signature'}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <img src={principalSignatureUrl} alt={`Signature ${principalSupervisorName}`} className="h-9 object-contain mx-auto" />
                          <div className="text-[9px] text-emerald-600 font-bold">✓ Signature Manuelle Apposée</div>
                        </div>
                      )
                    ) : (
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-full text-[9px] font-bold">
                          En Attente de Signature
                        </span>
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              setSigningSupervisorRole('principal');
                              setShowPvPreviewModal(false);
                              setShowSignatureModal(true);
                            }}
                            className="text-[10px] text-[#1a3673] dark:text-sky-400 font-bold hover:underline cursor-pointer"
                          >
                            ✍️ Signer maintenant
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Surveillant Secondaire */}
                  <div className="p-3.5 rounded-2xl bg-card border border-border text-center space-y-1.5">
                    <div className="text-[10px] font-bold uppercase text-[#1a3673] dark:text-sky-400">
                      Surveillant Secondaire (Salle)
                    </div>
                    <div className="font-bold text-xs text-foreground dark:text-white">
                      {secondarySupervisorName}
                    </div>

                    {secondarySignatureUrl ? (
                      secondarySignatureUrl === 'DIGITAL_CERTIFIED_STAMP_ENCG' ? (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-full text-[9px] font-bold">
                            ✓ SIGNÉ & CERTIFIÉ ÉLECTRONIQUEMENT
                          </span>
                          <div className="text-[9px] text-slate-400 font-mono">
                            {detailsData?.exam?.locked_at ? `Horodaté le ${new Date(detailsData.exam.locked_at).toLocaleString('fr-FR')}` : 'Horodaté lors de la signature'}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <img src={secondarySignatureUrl} alt={`Signature ${secondarySupervisorName}`} className="h-9 object-contain mx-auto" />
                          <div className="text-[9px] text-emerald-600 font-bold">✓ Signature Manuelle Apposée</div>
                        </div>
                      )
                    ) : (
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-full text-[9px] font-bold">
                          En Attente de Signature
                        </span>
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              setSigningSupervisorRole('secondary');
                              setShowPvPreviewModal(false);
                              setShowSignatureModal(true);
                            }}
                            className="text-[10px] text-[#1a3673] dark:text-sky-400 font-bold hover:underline cursor-pointer"
                          >
                            ✍️ Signer maintenant
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Seal & QR Verification Footer */}
                <div className="p-3 bg-card rounded-2xl border border-border flex items-center justify-between text-[10px] text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Empreinte SHA-256 : <strong className="font-mono text-slate-700 dark:text-foreground">{pvLockSeal || `SHA256:ENCG-FES-${id}-CONFIRMED`}</strong></span>
                  </div>
                  <span className="text-[9px] text-slate-400">Authentification Électronique ENCG Fès</span>
                </div>
              </div>

              <div className="flex justify-between items-center pt-2">
                {!signatureDataUrl && (
                  <Button
                    onClick={() => {
                      setShowPvPreviewModal(false);
                      setShowSignatureModal(true);
                    }}
                    className="bg-amber-500 hover:bg-amber-600 text-[#1a3673] rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    ✍️ Apposer ma Signature (Pad / Certificat)
                  </Button>
                )}
                <div className="flex gap-2 ml-auto">
                  <Button variant="outline" onClick={() => setShowPvPreviewModal(false)} className="rounded-xl font-bold text-xs cursor-pointer">
                    Fermer
                  </Button>
                  <Button
                    onClick={handleDownloadFraudReport}
                    className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <AlertTriangle className="w-4 h-4" /> Télécharger PV de Fraude (PDF)
                  </Button>
                  <Button onClick={handlePrintOfficialPV} className="bg-[#1a3673] hover:bg-[#163882] text-white rounded-xl font-bold text-xs flex items-center gap-2 shadow-md cursor-pointer">
                    <Printer className="w-4 h-4" /> Imprimer le PV Officiel A4 (PDF)
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Fraud Incident Modal */}
        {showFraudModal && selectedStudentForFraud && (
          <div className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-card border border-rose-200 rounded-2xl p-6 max-w-lg w-full shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center font-bold">
                    🚨
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground dark:text-white">Signalement de Fraude / Incident</h3>
                    <p className="text-xs text-muted-foreground">Candidat : {selectedStudentForFraud.name} ({selectedStudentForFraud.cne})</p>
                  </div>
                </div>
                <button onClick={() => setShowFraudModal(false)} className="p-2 text-slate-400 hover:text-muted-foreground rounded-xl">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 text-xs text-rose-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-rose-800">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    Règle Réglementaire ENCG — Sanction Automatique
                  </div>
                  <p className="text-[11px] opacity-90">
                    Tout signalement de fraude attribue <strong>d'office la note 0.00 / 20</strong> au module concerné dans la matrice des délibérations avec la mention <strong>"FRAUDE"</strong>. Le dossier est transmis au Conseil de Discipline.
                  </p>
                </div>

                {/* Custom Styled Dropdown: Type d'Incident */}
                <div className="space-y-1.5 relative">
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Type d'Incident *</label>
                  
                  {/* Dropdown Trigger */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsTypeDropdownOpen(!isTypeDropdownOpen)
                      setIsSanctionDropdownOpen(false)
                    }}
                    className={cn(
                      "w-full px-3.5 py-2.5 bg-card border rounded-2xl text-xs font-bold text-foreground dark:text-white transition-all flex items-center justify-between shadow-xs hover:border-slate-300 dark:hover:border-slate-600 cursor-pointer",
                      isTypeDropdownOpen ? "border-[#1a3673] ring-2 ring-[#1a3673]/10 dark:ring-sky-500/20" : "border-border"
                    )}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      {fraudType === 'fraude' && <span className="text-base">🚨</span>}
                      {fraudType === 'usurpation' && <span className="text-base">🪪</span>}
                      {fraudType === 'retard' && <span className="text-base">⏱️</span>}
                      {fraudType === 'refus_signature' && <span className="text-base">📄</span>}
                      {fraudType === 'perturbation' && <span className="text-base">⚠️</span>}
                      
                      <div className="text-left truncate">
                        <span className="font-bold text-foreground dark:text-white">
                          {fraudType === 'fraude' && 'Fraude / Triche'}
                          {fraudType === 'usurpation' && 'Usurpation d\'identité / Substitution'}
                          {fraudType === 'retard' && 'Retard majeur (> 30 minutes)'}
                          {fraudType === 'refus_signature' && 'Refus de signer la feuille d\'émargement'}
                          {fraudType === 'perturbation' && 'Perturbation du déroulement de l\'épreuve'}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-muted-foreground font-normal block truncate">
                          {fraudType === 'fraude' && 'Téléphone, copion, aides illicites'}
                          {fraudType === 'usurpation' && 'Substitution de candidat / Faux document'}
                          {fraudType === 'retard' && 'Arrivée après distribution de l\'épreuve'}
                          {fraudType === 'refus_signature' && 'Refus de signer la liste officielle'}
                          {fraudType === 'perturbation' && 'Trouble à l\'ordre de l\'épreuve'}
                        </span>
                      </div>
                    </div>
                    <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0", isTypeDropdownOpen && "rotate-180 text-[#1a3673] dark:text-sky-400")} />
                  </button>

                  {/* Dropdown Menu Popup */}
                  {isTypeDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 z-50 bg-card border border-border rounded-2xl shadow-sm p-1.5 space-y-1 backdrop-blur-xl animate-in fade-in zoom-in-95">
                      {[
                        { value: 'fraude', label: 'Fraude / Triche', sublabel: 'Téléphone, copion, aides illicites', icon: '🚨' },
                        { value: 'usurpation', label: 'Usurpation d\'identité', sublabel: 'Substitution de candidat / Faux document', icon: '🪪' },
                        { value: 'retard', label: 'Retard majeur', sublabel: 'Arrivée après distribution (> 30 min)', icon: '⏱️' },
                        { value: 'refus_signature', label: 'Refus de signature', sublabel: 'Refus de signer la feuille d\'émargement', icon: '📄' },
                        { value: 'perturbation', label: 'Perturbation de salle', sublabel: 'Trouble à l\'ordre de l\'examen', icon: '⚠️' },
                      ].map((item) => {
                        const isSelected = fraudType === item.value
                        return (
                          <button
                            key={item.value}
                            type="button"
                            onClick={() => {
                              setFraudType(item.value as any)
                              setIsTypeDropdownOpen(false)
                            }}
                            className={cn(
                              "w-full px-3 py-2 rounded-xl text-left transition-all flex items-center justify-between cursor-pointer group",
                              isSelected
                                ? "bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 font-bold"
                                : "hover:bg-muted/50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-foreground"
                            )}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="text-base">{item.icon}</span>
                              <div>
                                <div className="text-xs font-bold">{item.label}</div>
                                <div className="text-[10px] text-slate-400 font-medium">{item.sublabel}</div>
                              </div>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Custom Styled Dropdown: Portée de la Sanction */}
                <div className="space-y-1.5 relative">
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Portée de la Sanction (Conseil de Discipline)</label>
                  
                  {/* Dropdown Trigger */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsSanctionDropdownOpen(!isSanctionDropdownOpen)
                      setIsTypeDropdownOpen(false)
                    }}
                    className={cn(
                      "w-full px-3.5 py-2.5 bg-card border rounded-2xl text-xs font-bold text-foreground dark:text-white transition-all flex items-center justify-between shadow-xs hover:border-slate-300 dark:hover:border-slate-600 cursor-pointer",
                      isSanctionDropdownOpen ? "border-[#1a3673] ring-2 ring-[#1a3673]/10 dark:ring-sky-500/20" : "border-border"
                    )}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      {sanctionScope === 'module' && <span className="text-base">📘</span>}
                      {sanctionScope === 'semestre' && <span className="text-base">📚</span>}
                      {sanctionScope === 'exclusion' && <span className="text-base">🚫</span>}
                      
                      <div className="text-left truncate">
                        <span className="font-bold text-foreground dark:text-white">
                          {sanctionScope === 'module' && 'Module Unique (Défaut)'}
                          {sanctionScope === 'semestre' && 'Semestre Entier'}
                          {sanctionScope === 'exclusion' && 'Exclusion Temporaire / Annulation'}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-muted-foreground font-normal block truncate">
                          {sanctionScope === 'module' && 'Note 0.00/20 attribuée au module de l\'examen'}
                          {sanctionScope === 'semestre' && 'Note 0.00/20 étendue à tous les modules de la session'}
                          {sanctionScope === 'exclusion' && 'Annulation de l\'année universitaire'}
                        </span>
                      </div>
                    </div>
                    <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0", isSanctionDropdownOpen && "rotate-180 text-[#1a3673] dark:text-sky-400")} />
                  </button>

                  {/* Dropdown Menu Popup */}
                  {isSanctionDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 z-50 bg-card border border-border rounded-2xl shadow-sm p-1.5 space-y-1 backdrop-blur-xl animate-in fade-in zoom-in-95">
                      {[
                        { value: 'module', label: 'Module Unique (Défaut)', sublabel: 'Note 0.00/20 attribuée au module de l\'examen', icon: '📘' },
                        { value: 'semestre', label: 'Semestre Entier', sublabel: 'Note 0.00/20 étendue à tous les modules de la session', icon: '📚' },
                        { value: 'exclusion', label: 'Exclusion / Annulation', sublabel: 'Annulation de l\'année universitaire et comparution', icon: '🚫' },
                      ].map((item) => {
                        const isSelected = sanctionScope === item.value
                        return (
                          <button
                            key={item.value}
                            type="button"
                            onClick={() => {
                              setSanctionScope(item.value as any)
                              setIsSanctionDropdownOpen(false)
                            }}
                            className={cn(
                              "w-full px-3 py-2 rounded-xl text-left transition-all flex items-center justify-between cursor-pointer group",
                              isSelected
                                ? "bg-primary/5 dark:bg-indigo-950/40 text-primary dark:text-indigo-200 font-bold"
                                : "hover:bg-muted/50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-foreground"
                            )}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="text-base">{item.icon}</span>
                              <div>
                                <div className="text-xs font-bold">{item.label}</div>
                                <div className="text-[10px] text-slate-400 font-medium">{item.sublabel}</div>
                              </div>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-primary dark:text-indigo-400 shrink-0" />}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>


                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Description des Faits *</label>
                  <textarea
                    value={fraudDescription}
                    onChange={e => setFraudDescription(e.target.value)}
                    placeholder="Expliquez en détail les circonstances constatées par l'équipe de surveillance..."
                    rows={3}
                    className="w-full px-3 py-2.5 bg-muted/50 dark:bg-card border border-border text-xs font-medium text-foreground dark:text-white outline-none resize-none rounded-[var(--control-radius)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Objets Confisqués (Optionnel)</label>
                  <input
                    type="text"
                    value={confiscatedItems}
                    onChange={e => setConfiscatedItems(e.target.value)}
                    placeholder="ex: iPhone 13 Noir, Feuille A4 manuscrite dissimulée"
                    className="w-full px-3 py-2.5 bg-muted/50 dark:bg-card border border-border text-xs font-medium text-foreground dark:text-white outline-none rounded-[var(--control-radius)]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-border pt-4">
                <Button variant="outline" onClick={() => setShowFraudModal(false)} className="rounded-xl font-bold text-xs">Annuler</Button>
                <Button onClick={handleSubmitFraudReport} className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs px-6 shadow-lg">
                  🚨 Enregistrer l'Incident au PV
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Signature Modal */}
        {showSignatureModal && (
          <div className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-card border border-border rounded-2xl p-6 max-w-lg w-full shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h3 className="text-base font-bold text-foreground dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-amber-500" /> Signature Officielle du PV d'Examen
                </h3>
                <button onClick={() => setShowSignatureModal(false)} className="p-1 text-slate-400 hover:text-muted-foreground cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Professor Role Selection */}
              <div className="p-3 bg-blue-50/60 dark:bg-slate-800/80 rounded-2xl border border-primary/20 dark:border-border">
                <span className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2">
                  Partie à Signer (Choix de l'Enseignant)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSigningSupervisorRole('principal')}
                    className={cn(
                      "py-2 px-3 rounded-xl text-xs font-bold transition-all border text-left flex flex-col gap-0.5 cursor-pointer",
                      signingSupervisorRole === 'principal'
                        ? "bg-[#1a3673] text-white border-[#1a3673] shadow-xs ring-2 ring-[#1a3673]/20"
                        : "bg-card text-slate-700 dark:text-foreground border-border hover:border-slate-300"
                    )}
                  >
                    <span className="text-[10px] uppercase font-bold tracking-wider text-amber-300">👑 Surveillant Principal</span>
                    <span className="font-bold text-xs truncate">{principalSupervisorName}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSigningSupervisorRole('secondary')}
                    className={cn(
                      "py-2 px-3 rounded-xl text-xs font-bold transition-all border text-left flex flex-col gap-0.5 cursor-pointer",
                      signingSupervisorRole === 'secondary'
                        ? "bg-[#1a3673] text-white border-[#1a3673] shadow-xs ring-2 ring-[#1a3673]/20"
                        : "bg-card text-slate-700 dark:text-foreground border-border hover:border-slate-300"
                    )}
                  >
                    <span className="text-[10px] uppercase font-bold tracking-wider text-sky-300">🧑‍🏫 Surveillant Secondaire</span>
                    <span className="font-bold text-xs truncate">{secondarySupervisorName}</span>
                  </button>
                </div>
              </div>

              {/* Mode Toggle Tabs */}
              <div className="flex items-center gap-1.5 bg-muted dark:bg-card p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setSignatureMode('digital')}
                  className={cn(
                    "flex-1 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                    signatureMode === 'digital' ? "bg-[#1a3673] text-white shadow-xs" : "text-muted-foreground dark:text-foreground hover:bg-slate-200 dark:hover:bg-slate-700"
                  )}
                >
                  <Sparkles className="w-3.5 h-3.5" /> Certificat Numérique ENCG
                </button>
                <button
                  type="button"
                  onClick={() => setSignatureMode('pad')}
                  className={cn(
                    "flex-1 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                    signatureMode === 'pad' ? "bg-[#1a3673] text-white shadow-xs" : "text-muted-foreground dark:text-foreground hover:bg-slate-200 dark:hover:bg-slate-700"
                  )}
                >
                  <FileText className="w-3.5 h-3.5" /> Pad Interactif (Stylet / Souris)
                </button>
              </div>

              {signatureMode === 'digital' ? (
                <div className="p-4 rounded-2xl bg-muted/50 dark:bg-slate-800/50 border border-border space-y-2">
                  <div className="text-xs font-bold text-slate-700 dark:text-foreground">
                    Signataire officiel : <strong className="text-[#1a3673] dark:text-sky-400">
                      {signingSupervisorRole === 'principal' ? `${principalSupervisorName} (Surveillant Principal)` : `${secondarySupervisorName} (Surveillant Secondaire)`}
                    </strong>
                  </div>
                  <div className="text-[11px] text-muted-foreground font-mono">
                    Horodatage certifié : {new Date().toLocaleString('fr-FR')}
                  </div>
                  <div className="pt-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-bold uppercase">
                      ✓ Certificat Cryptographique SHA-256 Prêt
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="border border-slate-300 dark:border-border rounded-2xl overflow-hidden bg-muted/50 relative">
                    <canvas
                      ref={canvasRef}
                      width={450}
                      height={150}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={draw}
                      onTouchEnd={stopDrawing}
                      className="w-full h-36 cursor-crosshair touch-none bg-card"
                    />
                    {!hasDrawn && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-400 text-xs font-bold">
                        Apposez votre signature ici (stylet, doigt ou souris)...
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button type="button" onClick={clearCanvas} className="text-xs text-muted-foreground font-bold hover:underline cursor-pointer">
                      Effacer et recommencer
                    </button>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <Button variant="outline" onClick={() => setShowSignatureModal(false)} className="rounded-xl text-xs font-bold">
                  Annuler
                </Button>
                <Button onClick={handleSaveSignature} className="bg-[#1a3673] hover:bg-[#163882] text-white rounded-xl font-bold text-xs">
                  ✓ Valider & Enregistrer la Signature
                </Button>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* 📜 DEDICATED OFFICIAL A4 PROCÈS-VERBAL PRINTABLE DOCUMENT (ONLY SHOWN DURING PRINTING) */}
      <div id="official-pv-printable" className="hidden print:block text-black bg-card">
        
        {/* Institutional Header with Official ENCG Logo */}
        <div className="border-b-2 border-[#1a3673] pb-3 mb-3 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <img src="/logo-encg.png" alt="Logo ENCG Fès" className="h-16 w-auto object-contain" />
            <div>
              <div className="text-[10pt] font-bold uppercase text-[#1a3673] tracking-wide">Royaume du Maroc</div>
              <div className="text-[8.5pt] font-bold text-foreground">Université Sidi Mohamed Ben Abdellah — Fès</div>
              <div className="text-[9.5pt] font-bold text-[#1a3673] tracking-tight">ÉCOLE NATIONALE DE COMMERCE ET DE GESTION</div>
              <div className="text-[8pt] font-bold text-muted-foreground uppercase tracking-widest">Service des Examens & de la Scolarité</div>
            </div>
          </div>
          <div className="text-right space-y-1">
            <div className="px-3 py-1 bg-[#1a3673] text-white font-bold text-[8.5pt] rounded tracking-wider inline-block uppercase">
              PV D'EXAMEN OFFICIEL
            </div>
            <div className="text-[8.5pt] font-mono text-slate-700">Année Académique : <strong>{new Date().getMonth() >= 8 ? `${new Date().getFullYear()}/${new Date().getFullYear() + 1}` : `${new Date().getFullYear() - 1}/${new Date().getFullYear()}`}</strong></div>
            <div className="text-[7.5pt] text-slate-400">Édité le : {new Date().toLocaleDateString('fr-FR')}</div>
          </div>
        </div>

        {/* Title */}
        <div className="text-center my-3 space-y-0.5">
          <h1 className="text-[13pt] text-[#1a3673] erp-page-title">
            PROCÈS-VERBAL OFFICIEL DE DÉROULEMENT ET D'ÉMARGEMENT D'EXAMEN
          </h1>
          <p className="text-[8.5pt] font-bold text-muted-foreground italic">
            Session Ordinaire — Contrôle Final Semestriel
          </p>
        </div>


        {/* Exam Details Table Grid */}
        <table className="w-full text-[9pt] border-collapse border border-slate-400 mb-4">
          <tbody>
            <tr>
              <td className="p-2 border border-slate-400 bg-muted font-bold w-1/4">Intitulé du Module :</td>
              <td className="p-2 border border-slate-400 font-bold text-[#1a3673]" colSpan={3}>
                {examObj?.module?.name || '—'}
              </td>
            </tr>
            <tr>
              <td className="p-2 border border-slate-400 bg-muted font-bold">Filière / Promotion :</td>
              <td className="p-2 border border-slate-400 font-semibold">{examObj?.module?.filiere?.name || '—'}</td>
              <td className="p-2 border border-slate-400 bg-muted font-bold">Groupe / Section :</td>
              <td className="p-2 border border-slate-400 font-semibold">{examObj?.group?.name || 'Tous Groupes'}</td>
            </tr>
            <tr>
              <td className="p-2 border border-slate-400 bg-muted font-bold">Lieu / Salle :</td>
              <td className="p-2 border border-slate-400 font-bold text-foreground">{examObj?.room?.name || '—'}</td>
              <td className="p-2 border border-slate-400 bg-muted font-bold">Horaires :</td>
              <td className="p-2 border border-slate-400 font-mono">
                {examObj?.start_time ? examObj.start_time.substring(0, 5) : '—'} {examObj?.end_time ? `- ${examObj.end_time.substring(0, 5)}` : ''}
              </td>
            </tr>
            <tr>
              <td className="p-2 border border-slate-400 bg-muted font-bold">Surveillant Responsable :</td>
              <td className="p-2 border border-slate-400 font-bold" colSpan={3}>
                {principalSupervisorName}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Bilan d'Émargement & Enveloppe summary box */}
        <div className="border-2 border-[#1a3673] rounded-lg p-3 mb-4 bg-muted/50 text-[9.5pt] font-sans">
          <div className="font-bold text-[#1a3673] uppercase tracking-wider mb-2 text-center border-b border-slate-300 pb-1">
            📦 BILAN OFFICIEL DU DÉROULEMENT ET RESTITUTION DES COPIES
          </div>
          <div className="grid grid-cols-4 gap-4 text-center font-bold">
            <div className="p-2 bg-card rounded border border-slate-300">
              <span className="text-[8pt] text-muted-foreground block uppercase">Effectif Convoqué</span>
              <span className="text-[12pt] font-bold text-foreground">{totalCount}</span>
            </div>
            <div className="p-2 bg-card rounded border border-slate-300">
              <span className="text-[8pt] text-muted-foreground block uppercase">Candidats Présents</span>
              <span className="text-[12pt] font-bold text-emerald-700">{presentCount}</span>
            </div>
            <div className="p-2 bg-card rounded border border-slate-300">
              <span className="text-[8pt] text-muted-foreground block uppercase">Candidats Absents</span>
              <span className="text-[12pt] font-bold text-red-700">{absentCount}</span>
            </div>
            <div className="p-2 bg-card rounded border border-slate-300">
              <span className="text-[8pt] text-muted-foreground block uppercase">Copies Rendues & Scellées</span>
              <span className="text-[12pt] font-bold text-[#1a3673]">{finalCopiesCount} copies</span>
            </div>
          </div>
        </div>

        {/* Absentees Nominative Table if any */}
        {absentCount > 0 && (
          <div className="mb-4">
            <div className="font-bold text-red-700 text-[9pt] uppercase mb-1">
              ❌ Liste Nominative des Candidats Absents ({absentCount}) :
            </div>
            <table className="w-full text-[8.5pt] border-collapse border border-slate-400">
              <thead>
                <tr className="bg-red-50 text-red-900 font-bold">
                  <th className="p-1.5 border border-slate-400 text-center w-12">N° Place</th>
                  <th className="p-1.5 border border-slate-400 text-left w-32">CNE / Apogée</th>
                  <th className="p-1.5 border border-slate-400 text-left">Nom et Prénom</th>
                  <th className="p-1.5 border border-slate-400 text-center w-28">Motif / Statut</th>
                </tr>
              </thead>
              <tbody>
                {candidates.filter(c => c.status === 'absent').map((c, i) => (
                  <tr key={i}>
                    <td className="p-1.5 border border-slate-400 text-center font-bold">{c.seat_number}</td>
                    <td className="p-1.5 border border-slate-400 font-mono">{c.cne}</td>
                    <td className="p-1.5 border border-slate-400 font-bold uppercase">{c.name}</td>
                    <td className="p-1.5 border border-slate-400 text-center font-bold text-red-700">ABI (Absent)</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Incident / Fraud Table if any */}
        {incidentsList.length > 0 && (
          <div className="mb-4">
            <div className="font-bold text-rose-700 text-[9pt] uppercase mb-1">
              🚨 Procès-Verbal des Incidents de Discipline & Fraudes ({incidentsList.length}) :
            </div>
            <table className="w-full text-[8.5pt] border-collapse border border-slate-400">
              <thead>
                <tr className="bg-rose-100 text-rose-900 font-bold">
                  <th className="p-1.5 border border-slate-400 text-left w-40">Étudiant</th>
                  <th className="p-1.5 border border-slate-400 text-left w-24">Type</th>
                  <th className="p-1.5 border border-slate-400 text-left">Description des faits</th>
                  <th className="p-1.5 border border-slate-400 text-left w-36">Objets Confisqués</th>
                </tr>
              </thead>
              <tbody>
                {incidentsList.map((inc, i) => (
                  <tr key={i}>
                    <td className="p-1.5 border border-slate-400 font-bold">{inc.student_name} ({inc.cne})</td>
                    <td className="p-1.5 border border-slate-400 font-bold uppercase text-rose-800">{inc.type}</td>
                    <td className="p-1.5 border border-slate-400">{inc.description}</td>
                    <td className="p-1.5 border border-slate-400 font-bold">{inc.confiscated_items || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Full Candidates Attendance Table */}
        <div className="mb-4">
          <div className="font-bold text-[#1a3673] text-[9pt] uppercase mb-1">
            📋 Registre d'Émargement des Candidats :
          </div>
          <table className="w-full text-[8.5pt] border-collapse border border-slate-400">
            <thead>
              <tr className="bg-muted text-[#1a3673] font-bold text-[8pt] uppercase">
                <th className="p-1.5 border border-slate-400 w-10 text-center">Place</th>
                <th className="p-1.5 border border-slate-400 w-28 text-left">CNE</th>
                <th className="p-1.5 border border-slate-400 text-left">Nom & Prénom</th>
                <th className="p-1.5 border border-slate-400 w-24 text-center">Émargement</th>
              </tr>
            </thead>
            <tbody>
              {candidates.map((c, i) => (
                <tr key={i} className={c.status === 'absent' ? 'bg-red-50/50' : ''}>
                  <td className="p-1.5 border border-slate-400 text-center font-bold">{c.seat_number}</td>
                  <td className="p-1.5 border border-slate-400 font-mono">{c.cne}</td>
                  <td className="p-1.5 border border-slate-400 font-bold uppercase">{c.name}</td>
                  <td className="p-1.5 border border-slate-400 text-center font-bold">
                    {c.status === 'present' && <span className="text-emerald-700">✓ Présent ({c.checkin_time || 'OK'})</span>}
                    {c.status === 'late' && <span className="text-amber-700">⏱️ Retard ({c.checkin_time})</span>}
                    {c.status === 'absent' && <span className="text-red-700 font-bold">ABSENT</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Official Signatures & SHA-256 Seal Block */}
        <div className="mt-6 pt-4 border-t-2 border-slate-400 grid grid-cols-3 gap-4 text-[9pt]">
          <div className="border border-slate-300 rounded p-3 text-center space-y-2">
            <div className="font-bold text-[#1a3673]">Surveillant Principal :</div>
            <div className="text-[8pt] text-muted-foreground">{principalSupervisorName}</div>
            <div className="h-16 flex items-center justify-center">
              {principalSignatureUrl ? (
                principalSignatureUrl.startsWith('data:image') ? (
                  <img src={principalSignatureUrl} alt="Signature" className="h-14 object-contain" />
                ) : (
                  <span className="text-emerald-700 font-bold text-[8pt]">✓ Signé Électroniquement</span>
                )
              ) : (
                <span className="text-slate-400 italic text-[8pt]">(Non signé)</span>
              )}
            </div>
          </div>

          <div className="border border-slate-300 rounded p-3 text-center space-y-2">
            <div className="font-bold text-[#1a3673]">Surveillant Secondaire :</div>
            <div className="text-[8pt] text-muted-foreground">{secondarySupervisorName}</div>
            <div className="h-16 flex items-center justify-center">
              {secondarySignatureUrl ? (
                secondarySignatureUrl.startsWith('data:image') ? (
                  <img src={secondarySignatureUrl} alt="Signature" className="h-14 object-contain" />
                ) : (
                  <span className="text-emerald-700 font-bold text-[8pt]">✓ Signé Électroniquement</span>
                )
              ) : (
                <span className="text-slate-400 italic text-[8pt]">(Non signé)</span>
              )}
            </div>
          </div>

          <div className="border border-slate-300 rounded p-3 text-center space-y-2">
            <div className="font-bold text-[#1a3673]">Certification Examens :</div>
            <div className="text-[8pt] text-muted-foreground">ENCG Fès</div>
            <div className="h-16 flex items-center justify-center gap-2">
              <QRCodeSVG value={`https://encg.usmba.ac.ma/verify-exam-pv?id=${id}&seal=${pvLockSeal || 'OFFICIAL-PV'}`} size={48} />
              <div className="text-left text-[6.5pt] font-mono text-muted-foreground space-y-0.5">
                <div><b>Sceau SHA-256 :</b></div>
                <div className="break-all">{pvLockSeal ? pvLockSeal.substring(0, 24) : 'SHA256:ENCG-PV-STAMP'}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 text-center text-[7.5pt] text-muted-foreground border-t border-slate-300 pt-2">
          École Nationale de Commerce et de Gestion (ENCG Fès) — B.P. 26A Allal Ben Abdellah, Fès | Tél: +212 535 60 03 54 | Document Officiel Infalsifiable
        </div>

      </div>

      {/* Emergency 1-Click Proctor Replacement Modal (Jour J) */}
      {replacingSurv && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 print:hidden">
          <div className="w-full max-w-2xl rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between bg-[#0B1F3F] px-5 py-4 text-white">
              <div>
                <h2 className="text-base font-bold">Remplacement d’urgence (Jour J)</h2>
                <p className="text-xs text-blue-100/80">
                  {replacingSurv.label} actuel : <strong>{replacingSurv.currentName}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplacingSurv(null)}
                className="rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1 text-xs font-bold cursor-pointer"
              >
                Fermer
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={replacementSearch}
                  onChange={(e) => setReplacementSearch(e.target.value)}
                  placeholder="Rechercher un enseignant libre…"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={replacementReason}
                  onChange={(e) => setReplacementReason(e.target.value)}
                  placeholder="Motif (optionnel, ex: empêchement)"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {replacementLoading && (
                  <p className="py-8 text-center text-sm text-muted-foreground">Recherche des enseignants disponibles…</p>
                )}
                {!replacementLoading && replacementCandidates.length === 0 && (
                  <p className="py-8 text-center text-sm text-muted-foreground">Aucun enseignant libre sur ce créneau.</p>
                )}
                {!replacementLoading && replacementCandidates
                  .filter((c) => {
                    const q = replacementSearch.trim().toLowerCase()
                    if (!q) return true
                    return `${c.name} ${c.department} ${c.email}`.toLowerCase().includes(q)
                  })
                  .map((cand: any) => (
                    <div
                      key={cand.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-foreground">{cand.name}</span>
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            {cand.today_count} séance(s) · {cand.today_hours}h
                          </span>
                          {cand.over_daily_limit && (
                            <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                              &gt; 6h/jour
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {cand.department} · {cand.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isSubmittingReplacement}
                        onClick={() => void handleConfirmReplacement(cand.id)}
                        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:opacity-90 disabled:opacity-50 cursor-pointer"
                      >
                        Confirmer le remplacement
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
