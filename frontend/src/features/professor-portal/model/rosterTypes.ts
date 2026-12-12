export interface SectionOption {
  group_id: number;
  group_code: string;
  filiere_name: string;
  semester: string;
  academic_year: string;
  sub_groups: string[];
}

export interface ModuleOption {
  module_id: number;
  module_name: string;
  module_code: string;
  sections: SectionOption[];
}

export interface ExamPeriod {
  id: string | number;
  name: string;
  type: string;
  start_date: string;
  end_date: string;
}

export interface OptionsPayload {
  modules: ModuleOption[];
  exam_periods?: ExamPeriod[];
  current_exam_period?: ExamPeriod | null;
}

export interface StudentRow {
  id: number;
  matricule: string;
  cne: string;
  massar_code: string;
  cin: string;
  first_name: string;
  last_name: string;
  section: string;
  sub_group: string;
  gender?: 'M' | 'F';
}

export type ListMode = 'section' | 'subgroup';
export type PdfMode = 'emargement' | 'seances';
export type PdfOrientation = 'portrait' | 'paysage';
export type ViewMode = 'table' | 'cards' | 'voice';
export type AttendanceFilter = 'all' | 'present' | 'absent' | 'annotated';
export type AnnotationTag = 'justifie' | 'retard' | 'exclusion' | 'rattrapage' | 'remarque';

export interface StudentAnnotation {
  text: string;
  tag?: AnnotationTag;
}

export interface RattrapageAttendanceRecord {
  studentId: number;
  status: 'present' | 'absent' | 'retard' | 'excuse';
  note?: string;
  regularized?: boolean;
}

export interface RattrapageSession {
  id: string;
  originalSeance: string;
  date: string;
  timeSlot: string;
  room: string;
  title: string;
  records: RattrapageAttendanceRecord[];
  createdAt: string;
}

export interface SeanceData {
  absentIds: number[];
  annotations: Record<number, StudentAnnotation>;
  isLocked: boolean;
  date: string;
  savedAt?: string;
  isSavedToDb?: boolean;
  session_id?: number;
  rattrapages?: RattrapageSession[];
}

export interface ScheduleItem {
  id: number;
  module_id: number;
  module_code: string;
  module_name: string;
  group_id: number;
  group_code: string;
  filiere_name?: string;
  semester?: string;
  day_of_week: number; // 1=Monday … 7=Sunday
  day_name: string;   // "Lundi", "Mardi"…
  start_time: string; // "08:00"
  end_time: string;
  room?: string;
  type: string;       // "CM", "TD", "TP"
  sub_groups?: string[];
}

export const SEANCES = Array.from({ length: 12 }, (_, i) => `S${i + 1}`);

export const TAG_CONFIG: Record<AnnotationTag, { label: string; bg: string; text: string; border: string }> = {
  justifie: { label: 'Justifié', bg: 'bg-emerald-500/15', text: 'text-emerald-300', border: 'border-emerald-500/30' },
  retard: { label: 'Retard', bg: 'bg-amber-500/15', text: 'text-amber-300', border: 'border-amber-500/30' },
  exclusion: { label: 'Exclusion', bg: 'bg-rose-500/15', text: 'text-rose-300', border: 'border-rose-500/30' },
  rattrapage: { label: 'Rattrapage', bg: 'bg-purple-500/15', text: 'text-purple-300', border: 'border-purple-500/30' },
  remarque: { label: 'Remarque', bg: 'bg-blue-500/15', text: 'text-blue-300', border: 'border-blue-500/30' },
};

/** Returns the date (YYYY-MM-DD) of the given ISO day within the current academic week (Monday to Saturday). */
export function getDateForScheduleDay(dayOfWeek: number): string {
  const today = new Date();
  const todayJs = today.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const currentIsoDay = todayJs === 0 ? 7 : todayJs; // 1=Mon ... 7=Sun

  const monday = new Date(today);
  monday.setDate(today.getDate() - (currentIsoDay - 1));

  const target = new Date(monday);
  target.setDate(monday.getDate() + (dayOfWeek - 1));

  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
