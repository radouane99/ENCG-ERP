import api from '@shared/lib/api';
import type { ExamPayload,RoomConflictPayload } from '../../types/models';

export const examsApi = {
  // Exams
  getExams: async (params?: { filiere_id?: number | ''; session_id?: number | ''; semester_number?: number | '' }) => {
    const response = await api.get('/exams', { params });
    return response.data.data;
  },

  // Retakes
  getRetakes: async (params?: { filiere_id?: string; module_id?: string; session?: string; reason?: string; status?: string }) => {
    const response = await api.get('/retakes', { params });
    return response.data;
  },
  updateRetakeStatus: async (id: number, status: 'Accordé' | 'Refusé' | 'En attente', note?: string) => {
    const response = await api.patch(`/retakes/${id}/status`, { status, note });
    return response.data;
  },
  // #4 — Bulk update
  bulkUpdateRetakeStatus: async (ids: number[], status: 'Accordé' | 'Refusé', note?: string) => {
    const response = await api.post('/retakes/bulk-status', { ids, status, note });
    return response.data;
  },
  // #6 — Student uploads justification document
  uploadRetakeJustification: async (id: number, file: File) => {
    const formData = new FormData();
    formData.append('document', file);
    const response = await api.post(`/retakes/${id}/upload-justification`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // Convocations
  getExamLiveStats: async (examId: number) => {
    const response = await api.get(`/exam-planning/${examId}/live-stats`); // Temp reuse
    return response.data;
  },
  getGlobalLiveStats: async (sessionId: number) => {
    const response = await api.get(`/convocations/session/${sessionId}/live-stats`);
    return response.data;
  },
  getIncidents: async (sessionId?: number) => {
    const response = await api.get(`/exam-incidents`, { params: { session_id: sessionId } });
    return response.data;
  },
  reportIncident: async (data: any) => {
    const response = await api.post(`/exam-incidents`, data);
    return response.data;
  },
  // Convocations Dashboard
  getConvocationSessionStats: async (sessionId: number) => {
    const response = await api.get(`/convocations/session/${sessionId}/stats`);
    return response.data.data;
  },
  getConvocationSessionList: async (sessionId: number, filiere?: string) => {
    const params = filiere && filiere !== 'Toutes les filières' ? { filiere } : {};
    const response = await api.get(`/convocations/session/${sessionId}/list`, { params });
    return response.data.data;
  },
  generateSessionConvocations: async (sessionId: number) => {
    const response = await api.post('/convocations/generate-session', { session_id: sessionId });
    return response.data;
  },
  sendSessionEmails: async (sessionId: number) => {
    const response = await api.post('/convocations/send-session', { session_id: sessionId });
    return response.data;
  },
  sendCampusSms: async (sessionId: number) => {
    const response = await api.post(`/convocations/session/${sessionId}/campus-sms`);
    return response.data;
  },
  generateSession: async (sessionId: number, filiereId: number, semesterNumber?: number, options?: { modules_per_day?: number; day_slot_mode?: string; module_ids?: number[]; start_date?: string }) => {
    const data: any = { session_id: sessionId, filiere_id: filiereId };
    if (semesterNumber) data.semester_number = semesterNumber;
    if (options?.modules_per_day) data.modules_per_day = options.modules_per_day;
    if (options?.day_slot_mode) data.day_slot_mode = options.day_slot_mode;
    if (options?.module_ids && options.module_ids.length > 0) data.module_ids = options.module_ids;
    if (options?.start_date) data.start_date = options.start_date;
    const response = await api.post('/exam-planning/auto-generate-batch', data);
    return response.data;
  },
  resetSession: async (sessionId: number, filiereId?: number, semesterNumber?: number) => {
    const data: any = { session_id: sessionId };
    if (filiereId) data.filiere_id = filiereId;
    if (semesterNumber) data.semester_number = semesterNumber;
    const response = await api.delete('/exam-planning/reset', { data });
    return response.data;
  },
  createExam: async (data: ExamPayload) => {
    const response = await api.post('/exam-planning/store', data);
    return response.data;
  },
  checkRoomConflict: async (data: RoomConflictPayload) => {
    const response = await api.post('/exam-planning/check-conflict', data);
    return response.data;
  },
  getStudentConvocations: async (studentId?: number) => {
    if (studentId) {
      const response = await api.get(`/exam-planning/student/${studentId}`);
      return response.data;
    }
    const response = await api.get('/student-portal/convocations');
    return response.data.convocations;
  },
  downloadConvocationPdf: async (convocationId: number) => {
    const response = await api.get(`/exam-planning/student/${convocationId}/download`, {
      responseType: 'blob'
    });
    return response.data;
  },
  previewConvocationPdf: async (convocationId: number) => {
    const response = await api.get(`/exam-planning/student/${convocationId}/preview`, {
      responseType: 'blob'
    });
    return response.data;
  },
  downloadSurveillantConvocationPdf: async (surveillanceId: number) => {
    const response = await api.get(`/exam-planning/surveillant/${surveillanceId}/download`, {
      responseType: 'blob'
    });
    return response.data;
  },
  previewSurveillantConvocationPdf: async (surveillanceId: number) => {
    const response = await api.get(`/exam-planning/surveillant/${surveillanceId}/preview`, {
      responseType: 'blob'
    });
    return response.data;
  },
  downloadAttendanceSheetPdf: async (examId: number) => {
    const response = await api.get(`/admin/exams/${examId}/attendance-sheet`, {
      responseType: 'blob'
    });
    return response.data;
  },
  generateConvocations: async (examId: number) => {
    const response = await api.post(`/exam-planning/${examId}/generate-convocations`);
    return response.data;
  },
  sendConvocations: async (examId: number) => {
    const response = await api.post(`/exam-planning/${examId}/send-emails`);
    return response.data;
  },
  batchDownloadPdf: async (sessionId: number, seatingIds: number[]) => {
    const response = await api.post(`/exam-planning/session/${sessionId}/batch-pdf`, { seating_ids: seatingIds }, {
      responseType: 'blob'
    });
    return response.data;
  },
  sendBatchEmails: async (sessionId: number, seatingIds: number[]) => {
    const response = await api.post(`/exam-planning/session/${sessionId}/send-batch-emails`, { seating_ids: seatingIds });
    return response.data;
  },
  batchDownloadSurveillantsPdf: async (sessionId: number, surveillanceIds: number[]) => {
    const response = await api.post(`/exam-planning/session/${sessionId}/surveillants-batch-pdf`, { seating_ids: surveillanceIds }, {
      responseType: 'blob'
    });
    return response.data;
  },
  sendBatchSurveillantsEmails: async (sessionId: number, surveillanceIds: number[]) => {
    const response = await api.post(`/exam-planning/session/${sessionId}/send-batch-surveillants-emails`, { surveillance_ids: surveillanceIds });
    return response.data;
  },
  sendBatchSurveillantsWhatsApp: async (sessionId: number, surveillanceIds: number[]) => {
    const response = await api.post(`/exam-planning/session/${sessionId}/send-batch-surveillants-whatsapp`, { surveillance_ids: surveillanceIds });
    return response.data;
  },
  downloadStudentConvocation: async (id: number) => {
    const response = await api.get(`/student-portal/convocations/${id}/download`, { responseType: 'blob' });
    return response.data;
  },
  declareAbsence: async (id: number, data: FormData) => {
    const response = await api.post(`/student-portal/convocations/${id}/declare-absence`, data, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  },
  askExamAssistant: async (examId: number, query: string) => {
    const response = await api.post(`/student-portal/ai/exam-assistant`, { exam_id: examId, query });
    return response.data;
  },
  
  notifyAbsents: async (examId: number) => {
    const response = await api.post(`/exam-planning/${examId}/notify-absents`);
    return response.data;
  },
  getExamDetails: async (examId: number) => {
    const response = await api.get(`/exam-planning/${examId}/details`);
    return response.data.data;
  },
  autoAssignProctors: async (sessionId: number) => {
    const response = await api.post(`/exam-planning/${sessionId}/auto-assign-proctors`);
    return response.data;
  },
  getProctorAssignmentData: async (sessionId: number) => {
    const response = await api.get(`/exam-planning/${sessionId}/proctor-assignment-data`);
    return response.data;
  },
  saveManualProctorAssignments: async (
    sessionId: number,
    assignments: Array<{
      exam_id: number;
      room_id?: number | null;
      principal_id?: number | null;
      secondary_ids?: number[];
    }>
  ) => {
    const response = await api.post(`/exam-planning/${sessionId}/manual-assign-proctors`, { assignments });
    return response.data;
  },

  // Professor Availability
  getProfessorAvailabilities: async () => {
    const response = await api.get('/professor-availability');
    return response.data.data;
  },
  alertProfessors: async (professorIds: number[]) => {
    const response = await api.post('/professor-availability/alert', { professor_ids: professorIds });
    return response.data;
  },

  // Schedule Change Requests
  getScheduleChangeRequests: async () => {
    const response = await api.get('/timetable/change-requests');
    return response.data.data;
  },
  updateScheduleChangeStatus: async (id: number, status: 'approved' | 'rejected', review_note?: string) => {
    const response = await api.patch(`/timetable/change-requests/${id}/status`, { status, review_note });
    return response.data;
  },
  scanVerifyQr: async (qrToken: string) => {
    const response = await api.get(`/convocations/scan-verify/${qrToken}`);
    return response.data;
  },
  updateExamAttendance: async (qrToken: string, status: 'present' | 'late' | 'absent') => {
    const response = await api.post(`/convocations/update-attendance/${qrToken}`, { status });
    return response.data;
  },
  exportConvocationsZip: async (filiereId?: number) => {
    const response = await api.get('/convocations/export-zip', {
      params: { filiere_id: filiereId },
      responseType: 'blob'
    });
    return response.data;
  },
  queueBatchEmails: async (sessionId: number, targetType: 'students' | 'surveillants', ids: number[] = []) => {
    const response = await api.post(`/exam-planning/session/${sessionId}/queue-batch-emails`, {
      target_type: targetType,
      ids,
    });
    return response.data;
  },
  getEmailBatchStatus: async (sessionId: number, batchId?: string) => {
    const response = await api.get(`/exam-planning/session/${sessionId}/email-batch-status`, {
      params: batchId ? { batch_id: batchId } : undefined,
      suppressToast: true,
    } as any);
    return response.data?.data ?? null;
  },
  retryFailedEmails: async (sessionId: number, batchId: string) => {
    const response = await api.post(`/exam-planning/session/${sessionId}/retry-failed-emails`, {
      batch_id: batchId,
    });
    return response.data;
  },
  getAvailableReplacements: async (examId: number) => {
    const response = await api.get(`/exam-planning/${examId}/available-replacements`);
    return response.data?.data ?? [];
  },
  replaceProctor: async (
    examId: number,
    payload: { surveillance_id: number; replacement_professor_id: number; reason?: string }
  ) => {
    const response = await api.post(`/exam-planning/${examId}/replace-proctor`, payload, {
      suppressToast: true,
    } as any);
    return response.data;
  },
  splitExamRooms: async (
    examId: number,
    roomIds: number[],
    options?: { order_mode?: 'alphabetical' | 'cne' | 'anti_cheat_mixed'; strategy?: 'balanced' | 'fill_first' }
  ) => {
    const response = await api.post(`/exam-planning/${examId}/split-rooms`, {
      room_ids: roomIds,
      ...(options || {}),
    }, {
      suppressToast: true,
    } as any);
    return response.data;
  },
  getProctorEquity: async (sessionId: number) => {
    const response = await api.get(`/exam-planning/session/${sessionId}/proctor-equity`);
    return response.data;
  },
  getAbsenceJustifications: async () => {
    const response = await api.get('/exam-absences/justifications');
    return response.data?.data ?? [];
  },
  decideAbsenceJustification: async (id: number, decision: 'approved' | 'rejected', note?: string) => {
    const response = await api.post(`/exam-absences/justifications/${id}/decide`, { decision, note });
    return response.data;
  },
  recordCustodyTransition: async (
    examId: number,
    payload: { step: 'handed_to_scolarite' | 'handed_to_grader' | 'returned_graded'; recipient_name: string; copies_count: number; notes?: string }
  ) => {
    const response = await api.post(`/exams/${examId}/custody-transition`, payload);
    return response.data;
  },
  getExamPolicy: async () => {
    const response = await api.get('/exam-planning/policy', { suppressToast: true } as any);
    return response.data;
  },
  updateExamPolicy: async (policy: Record<string, any>) => {
    const response = await api.put('/exam-planning/policy', policy, { suppressToast: true } as any);
    return response.data;
  },
  resetExamPolicy: async () => {
    const response = await api.post('/exam-planning/policy/reset', {}, { suppressToast: true } as any);
    return response.data;
  },
  getExamRepartition: async (examId: number) => {
    const response = await api.get(`/exam-planning/${examId}/repartition`);
    return response.data?.data;
  },
  moveStudentSeating: async (
    examId: number,
    payload: { seating_id: number; target_room_id: number; target_seat_number?: number }
  ) => {
    const response = await api.post(`/exam-planning/${examId}/repartition/move-student`, payload, {
      suppressToast: true,
    } as any);
    return response.data;
  },
  bulkMoveSeatings: async (examId: number, seatingIds: number[], targetRoomId: number) => {
    const response = await api.post(`/exam-planning/${examId}/repartition/bulk-move`, {
      seating_ids: seatingIds,
      target_room_id: targetRoomId,
    }, {
      suppressToast: true,
    } as any);
    return response.data;
  },
  getExamSlots: async () => {
    const response = await api.get('/exam-planning/slots', { suppressToast: true } as any);
    return response.data;
  }
};
