import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ClubCalendarTab } from '../ClubCalendarTab';
import { ClubIdentityTab } from '../ClubIdentityTab';
import { ClubMessagingTab } from '../ClubMessagingTab';
import type { ClubActivity, ClubConflict, ClubMessageThread, ClubStat } from '../ClubTypes';

const mockClub: ClubStat = {
  id: 1,
  rank: 1,
  name: "Club d'Entrepreneuriat ENCG Fès",
  category: 'Entrepreneuriat & Finance',
  slogan: 'Innover, Entreprendre, Impacter',
  description: 'Club leader à ENCG Fès',
  logo_url: null,
  accent_color: '#0c2340',
  founded_year: '2016',
  president_name: 'Youssef Alami',
  president_email: 'president.club@encg-fes.ac.ma',
  president_phone: '0661458912',
  instagram_url: '',
  linkedin_url: '',
  is_active: true,
  members_count: 65,
  allocated_budget_dh: 20000,
  sponsoring_dh: 15000,
  total_budget_dh: 35000,
  total_spent_dh: 7150,
  remaining_budget_dh: 27850,
  budget_usage_pct: 20.4,
  budget_notes: '',
  activities_total: 2,
  activities_completed: 1,
  activities_pending: 0,
  total_participants: 258,
  total_speakers: 2,
  total_photos: 0,
  avg_rating: 5.0,
  feedback_count: 2,
  award_votes: 12,
  award_score: 95.5,
  activity_score: 78,
};

const mockActivity: ClubActivity = {
  id: 'act-1',
  club_id: 1,
  club_name: mockClub.name,
  club_category: mockClub.category,
  title: 'Forum Entreprises ENCG Fès',
  type: 'Conférence',
  event_date: new Date().toISOString().slice(0, 10),
  start_time: '09:00',
  end_time: '17:00',
  location: 'Amphithéâtre A',
  description: '',
  estimated_budget_dh: 10000,
  expected_participants: 200,
  participants_count: 240,
  external_guests_count: 18,
  speakers: [],
  sponsors: 'OCP',
  logistics: { sono: true, micros_count: 4, projector: true, podium: true, tables_count: 10, chairs_count: 200, banners: true, coffee_break: true, notes: '' },
  external_guests: [],
  poster_url: null,
  poster_status: 'approved',
  poster_feedback: '',
  checkin_token: 'evt-1',
  checkin_url: 'http://localhost/evenement/presence/evt-1',
  attendees: [],
  checked_in_count: 3,
  avg_rating: 5.0,
  feedback_count: 2,
  status: 'completed',
  expenses: [],
  total_spent_dh: 7150,
  photos: [],
  photos_count: 0,
};

const mockConflict: ClubConflict = {
  id: 'cnf-1',
  severity: 'high',
  type: 'same_room',
  date: mockActivity.event_date,
  location: 'Amphithéâtre A',
  activity_ids: ['act-1', 'act-2'],
  message: 'Conflit salle (Amphithéâtre A) entre deux clubs.',
};

const mockThread: ClubMessageThread = {
  id: 'thr-1',
  reply_token: 'msg-1',
  reply_url: 'http://localhost/clubs-encg/message/msg-1',
  club_id: 1,
  club_name: mockClub.name,
  subject: 'Formulaire Journée Intégration',
  kind: 'form',
  priority: 'urgent',
  deadline: '2026-09-25',
  form_fields: ['Responsable Stand'],
  form_answers: { 'Responsable Stand': 'Youssef Alami' },
  status: 'replied',
  messages: [
    { id: 'm1', sender_type: 'agent', sender_name: 'Agent Com', body: 'Merci de remplir ce formulaire.', created_at: '2026-09-01T10:00:00Z' },
    { id: 'm2', sender_type: 'club', sender_name: 'Youssef Alami', body: 'Formulaire complété !', created_at: '2026-09-02T10:00:00Z' },
  ],
  created_at: '2026-09-01T10:00:00Z',
  updated_at: '2026-09-02T10:00:00Z',
};

describe('Club Communication Hub Components', () => {
  it('renders Calendar Anti-Conflict alerts and selects activity on click', () => {
    const onSelect = vi.fn();
    render(
      <ClubCalendarTab
        activities={[mockActivity]}
        conflicts={[mockConflict]}
        onSelectActivity={onSelect}
      />
    );

    expect(screen.getByText(/Alerte\(s\) Anti-Conflit détectée\(s\)/i)).toBeTruthy();
    expect(screen.getByText(/Conflit salle \(Amphithéâtre A\)/i)).toBeTruthy();

    fireEvent.click(screen.getByText('Forum Entreprises ENCG Fès'));
    expect(onSelect).toHaveBeenCalledWith(mockActivity);
  });

  it('renders Club Identity cards with slogan, category, and president', () => {
    render(<ClubIdentityTab clubs={[mockClub]} onRefresh={async () => {}} />);

    expect(screen.getByText("Club d'Entrepreneuriat ENCG Fès")).toBeTruthy();
    expect(screen.getByText(/Innover, Entreprendre, Impacter/i)).toBeTruthy();
    expect(screen.getByText(/Youssef Alami/i)).toBeTruthy();
  });

  it('renders Direct Messaging inbox with custom form answers and chat thread', () => {
    render(
      <ClubMessagingTab
        clubs={[mockClub]}
        threads={[mockThread]}
        onRefresh={async () => {}}
      />
    );

    expect(screen.getAllByText('Formulaire Journée Intégration').length).toBeGreaterThan(0);
    expect(screen.getByText('Responsable Stand')).toBeTruthy();
    expect(screen.getAllByText(/Youssef Alami/i).length).toBeGreaterThan(0);
    expect(screen.getByText('Formulaire complété !')).toBeTruthy();
  });
});
