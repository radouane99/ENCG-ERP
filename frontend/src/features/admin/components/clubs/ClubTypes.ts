export interface ClubBureauMember {
  role_key: string;
  role_label: string;
  name: string;
  email: string;
  phone?: string;
}

export interface ClubCreationRequest {
  id: string;
  request_type?: 'creation' | 'renewal';
  club_id?: number | null;
  name: string;
  domiciled_at_encgf?: boolean;
  genre: string;
  slogan: string;
  description: string;
  creation_date?: string;
  objectives: string;
  requested_by_name: string;
  requested_by_email: string;
  cin_number?: string;
  cin_copy_url?: string | null;
  phone?: string;
  academic_email?: string;
  members_list_url?: string | null;
  academic_year?: string;
  proposed_president_email: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_note?: string;
  created_at: string;
}

export interface ClubPassationRequest {
  id: string;
  club_id: number;
  club_name: string;
  new_academic_year: string;
  reason: string;
  outgoing_president_name: string;
  outgoing_president_email: string;
  new_president_name: string;
  new_president_email: string;
  new_president_phone?: string;
  new_bureau: ClubBureauMember[];
  handover_notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_note?: string;
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
}

export interface ClubStat {
  id: number;
  rank: number;
  name: string;
  category: string;
  slogan: string;
  description: string;
  logo_url: string | null;
  stamp_url?: string | null;
  cert_theme?: {
    preset?: string;
    primary_color: string;
    accent_color: string;
    border_style: 'zellige_royal' | 'zellige_classic' | 'minimal_modern';
    custom_footer?: string;
  };
  accent_color: string;
  founded_year: string;
  president_name: string;
  president_email: string;
  president_phone: string;
  vice_president_name?: string;
  vice_president_email?: string;
  bureau?: ClubBureauMember[];
  instagram_url: string;
  linkedin_url: string;
  is_active: boolean;
  members_count: number;
  allocated_budget_dh: number;
  sponsoring_dh: number;
  total_budget_dh: number;
  total_spent_dh: number;
  remaining_budget_dh: number;
  budget_usage_pct: number;
  budget_notes: string;
  activities_total: number;
  activities_completed: number;
  activities_pending: number;
  total_participants: number;
  total_speakers: number;
  total_photos: number;
  avg_rating: number;
  feedback_count: number;
  award_votes: number;
  award_score: number;
  activity_score: number;
}

export interface ActivitySpeaker {
  name: string;
  role?: string;
  organization?: string;
  country?: string;
  affiliation?: string;
  email?: string;
  bio?: string;
  talk_title?: string;
}

export interface ActivityExpense {
  id: string;
  category: string;
  label: string;
  amount_dh: number;
  receipt_ref?: string;
  receipt_url?: string | null;
  receipt_original_name?: string | null;
  receipt_status?: 'pending' | 'verified' | 'rejected' | 'missing';
  receipt_feedback?: string;
  expense_date?: string;
  recorded_by?: string;
}

export interface ActivityPhoto {
  id: string;
  url: string;
  caption?: string;
  uploaded_at?: string;
}

export interface ClubLogistics {
  sono: boolean;
  micros_count: number;
  projector: boolean;
  visio?: boolean;
  podium: boolean;
  tables_count: number;
  chairs_count: number;
  banners: boolean;
  coffee_break: boolean;
  transport_hosting?: boolean;
  photo_video_coverage?: boolean;
  comm_poster?: boolean;
  comm_social_media?: boolean;
  comm_press_release?: boolean;
  comm_invitation?: boolean;
  comm_media_coverage?: boolean;
  notes: string;
}

export interface Phase2Checklist {
  accueil: boolean;
  ouverture: boolean;
  interventions: boolean;
  ateliers: boolean;
  qa: boolean;
  cloture: boolean;
}

export interface Phase3Bilan {
  actual_date: string;
  actual_participants: number;
  results_obtained: string;
  difficulties: string;
  recommendations: string;
  evaluation_score: number;
  archived_at: string | null;
}

export interface PlannedActivityItem {
  title: string;
  theme: string;
  type: string;
  objectives: string;
  description: string;
  has_sponsors: boolean;
  sponsors?: string;
  supervisor_name?: string;
  speakers_text?: string;
  event_date: string;
  duration_label: string;
  target_audience: string;
  expected_impact: string;
  location?: string;
}

export interface ClubAnnualProgram {
  id: string;
  club_id: number;
  club_name: string;
  academic_year: string;
  club_founded_date?: string;
  club_vocation?: string;
  members_summary: string;
  president_name: string;
  president_phone: string;
  president_email: string;
  planned_activities: PlannedActivityItem[];
  status: 'pending' | 'approved' | 'changes_requested' | 'rejected';
  admin_note?: string;
  imported_activity_ids?: string[];
  created_at: string;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
}

export interface ExternalGuest {
  full_name: string;
  cin?: string;
  organization?: string;
  vehicle_plate?: string;
}

export interface ActivityRegistration {
  ticket_code: string;
  full_name: string;
  cne_or_cin?: string;
  institution_or_org?: string;
  participant_status: 'student' | 'professor' | 'researcher' | 'professional' | 'partner' | 'other';
  filiere_or_dept?: string;
  email: string;
  phone?: string;
  checked_in: boolean;
  checked_in_at?: string | null;
  registered_at: string;
}

export interface ActivityAttendee {
  ref: string;
  full_name: string;
  cne_or_cin: string;
  email?: string;
  filiere_or_org?: string;
  attendee_type: 'student' | 'external';
  checked_in_at: string;
}

export interface ClubActivity {
  id: string;
  club_id: number;
  club_name: string;
  club_category: string;
  club_logo_url?: string | null;
  club_slogan?: string;
  title: string;
  theme?: string;
  objectives?: string;
  supervisor_name?: string;
  target_audience?: string;
  duration_label?: string;
  expected_impact?: string;
  has_sponsors?: boolean;
  program_schedule?: { time: string; title: string; speaker?: string }[];
  academic_year?: string;
  type: string;
  event_date: string;
  start_time: string;
  end_time: string;
  location: string;
  description: string;
  estimated_budget_dh: number;
  expected_participants: number;
  participants_count: number;
  external_guests_count: number;
  speakers: ActivitySpeaker[];
  sponsors: string;
  logistics: ClubLogistics;
  phase2_checklist?: Phase2Checklist;
  phase2_incidents?: string;
  phase3_bilan?: Phase3Bilan;
  is_archived?: boolean;
  lifecycle_phase?: 'avant' | 'pendant' | 'apres';
  status_history?: { status: string; label: string; by: string; at: string; note?: string }[];
  media_docs?: { id: string; title: string; kind: 'document' | 'video_link'; url: string; file_name?: string; uploaded_by?: string; uploaded_at?: string }[];
  external_guests: ExternalGuest[];
  poster_url: string | null;
  program_file_url?: string | null;
  closure_summary?: string;
  poster_status: 'none' | 'pending_review' | 'approved' | 'changes_requested';
  poster_feedback: string;
  checkin_token: string;
  checkin_url: string | null;
  host_token?: string;
  host_url?: string | null;
  max_capacity?: number | null;
  registration_deadline?: string | null;
  registrations?: ActivityRegistration[];
  registrations_count?: number;
  present_count?: number;
  absent_count?: number;
  attendance_rate_pct?: number;
  category_breakdown?: Record<string, number>;
  attendees: ActivityAttendee[];
  checked_in_count: number;
  avg_rating: number;
  feedback_count: number;
  status: 'draft' | 'pending' | 'under_review' | 'changes_requested' | 'approved' | 'completed' | 'rejected' | 'cancelled';
  admin_note?: string;
  expenses: ActivityExpense[];
  total_spent_dh: number;
  club_total_budget_dh?: number;
  club_total_spent_dh?: number;
  club_remaining_budget_dh?: number;
  club_budget_usage_pct?: number;
  photos: ActivityPhoto[];
  photos_count: number;
  submitted_by?: string;
}

export interface ClubConflict {
  id: string;
  severity: 'high' | 'medium';
  type: 'same_room' | 'same_day' | 'exam_period';
  date: string;
  location: string;
  activity_ids: string[];
  message: string;
}

export interface ClubApplication {
  id: string;
  club_id: number;
  club_name: string;
  full_name: string;
  cne: string;
  email: string;
  phone: string;
  filiere: string;
  pole: string;
  motivation: string;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
}

export interface ClubSponsor {
  id: string;
  club_id: number;
  club_name: string;
  company: string;
  contact_name: string;
  role: string;
  phone: string;
  email: string;
  status: 'prospect' | 'contacted' | 'confirmed' | 'partner';
  amount_dh: number;
  notes: string;
}

export interface ClubMessageItem {
  id: string;
  sender_type: 'agent' | 'club';
  sender_name: string;
  body: string;
  attachment_url?: string | null;
  attachment_name?: string | null;
  created_at: string;
}

export interface ClubMessageThread {
  id: string;
  reply_token: string;
  reply_url: string | null;
  club_id: number;
  club_name: string;
  subject: string;
  kind: 'message' | 'info_request' | 'form';
  priority: 'normal' | 'urgent';
  deadline?: string | null;
  form_fields: string[];
  form_answers: Record<string, string>;
  status: 'open' | 'replied' | 'closed';
  messages: ClubMessageItem[];
  created_at: string;
  updated_at: string;
}

export interface ClubEquipmentItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  condition: string;
  notes: string;
  status: 'available' | 'loaned';
  loaned_club_id: number | null;
  loaned_club_name: string | null;
  borrower_name: string | null;
  loaned_at: string | null;
  due_date: string | null;
  is_overdue: boolean;
}

export interface CampusRoom {
  id: number;
  name: string;
  type: string;
  capacity: number;
}

export interface HubOverview {
  kpis: {
    active_clubs: number;
    total_clubs: number;
    total_activities: number;
    pending_requests: number;
    completed_activities: number;
    archived_activities?: number;
    total_participants: number;
    total_budget_dh: number;
    total_spent_dh: number;
    remaining_budget_dh: number;
    conflicts_count: number;
    posters_pending_count: number;
    pending_applications_count: number;
    sponsors_count: number;
    threads_count: number;
    replied_threads_count: number;
    equipment_count: number;
    overdue_equipment_count: number;
    total_award_votes: number;
    pending_creation_requests_count?: number;
    pending_passation_requests_count?: number;
    pending_annual_programs_count?: number;
  };
  clubs: ClubStat[];
  activities: ClubActivity[];
  conflicts: ClubConflict[];
  applications: ClubApplication[];
  sponsors: ClubSponsor[];
  threads: ClubMessageThread[];
  equipment: ClubEquipmentItem[];
  creation_requests?: ClubCreationRequest[];
  passation_requests?: ClubPassationRequest[];
  annual_programs?: ClubAnnualProgram[];
  campus_rooms?: CampusRoom[];
  selected_academic_year?: string;
  available_years?: string[];
}

export const CLUB_GENRES = [
  'Entrepreneuriat & Finance',
  'Management & Leadership',
  'Marketing & Communication',
  'Culturel & Artistique',
  'Social & Humanitaire',
  'Sportif & Bien-être',
  'Tech, Data & Innovation',
  'Débat & Diplomatie',
  'Junior Entreprise',
];
