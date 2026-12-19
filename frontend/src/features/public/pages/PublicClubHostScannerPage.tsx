import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Camera, CheckCircle2, MapPin, ShieldCheck, Ticket, UserPlus, Users, XCircle,
} from 'lucide-react';
import api from '@shared/lib/api';
import { QrCameraScannerModal } from '@features/admin/components/clubs/QrCameraScannerModal';

interface HostEventData {
  id: string;
  title: string;
  club_name: string;
  club_logo_url: string | null;
  event_date: string;
  start_time: string;
  end_time: string;
  location: string;
  status: string;
  is_open: boolean;
  registrations_count: number;
  present_count: number;
  absent_count: number;
  attendance_rate_pct: number;
  recent_attendees: Array<{
    ref: string;
    full_name: string;
    cne_or_cin: string;
    filiere_or_org?: string;
    checked_in_at: string;
  }>;
}

export const PublicClubHostScannerPage: React.FC = () => {
  const { hostToken } = useParams();
  const [data, setData] = useState<HostEventData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [scanResult, setScanResult] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const [manual, setManual] = useState({ full_name: '', cne_or_cin: '', filiere_or_org: '' });
  const [savingManual, setSavingManual] = useState(false);

  const loadInfo = useCallback(async () => {
    if (!hostToken) return;
    try {
      const res = await api.get(`/public/club-host/${hostToken}`);
      setData(res.data?.data ?? null);
      setError(null);
    } catch {
      setError('Lien Agent d’Accueil invalide ou événement introuvable.');
    } finally {
      setLoading(false);
    }
  }, [hostToken]);

  useEffect(() => {
    void loadInfo();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadInfo();
    }, 5000);
    return () => window.clearInterval(interval);
  }, [loadInfo]);

  const validateTicket = async (ticketCode: string) => {
    if (!hostToken) return { ok: false, message: 'Token manquant.' };
    try {
      const res = await api.post(`/public/club-host/${hostToken}/scan`, { ticket_code: ticketCode });
      const msg = res.data?.message || 'Entrée validée !';
      const dup = Boolean(res.data?.duplicate);
      setScanResult({ type: dup ? 'warn' : 'ok', text: msg });
      await loadInfo();
      return { ok: true, duplicate: dup, message: msg };
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Billet invalide.';
      setScanResult({ type: 'err', text: msg });
      return { ok: false, message: msg };
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostToken || !manual.full_name.trim()) return;
    setSavingManual(true);
    try {
      const res = await api.post(`/public/club-host/${hostToken}/manual-checkin`, manual);
      setScanResult({ type: 'ok', text: res.data?.message || 'Pointage enregistré !' });
      setManual({ full_name: '', cne_or_cin: '', filiere_or_org: '' });
      await loadInfo();
    } catch {
      setScanResult({ type: 'err', text: 'Impossible d’enregistrer le pointage.' });
    } finally {
      setSavingManual(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 p-3 sm:p-6">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="rounded-3xl bg-[#0c2340] text-white p-5 shadow-xl border-b-4 border-amber-400">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" /> Mode Agent d’Accueil · ENCG Fès
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[10px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Sync live 5s
            </span>
          </div>
          {loading ? (
            <div className="py-6 text-center text-sm text-slate-300">Chargement...</div>
          ) : data ? (
            <div className="mt-3">
              <h1 className="text-xl font-black">{data.title}</h1>
              <div className="text-xs text-slate-300 mt-1 flex flex-wrap items-center gap-3">
                <span className="font-bold text-amber-300">{data.club_name}</span>
                <span>{data.event_date} ({data.start_time}–{data.end_time})</span>
                <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {data.location}</span>
              </div>
            </div>
          ) : (
            <div className="py-4 text-sm text-rose-300 font-bold">{error}</div>
          )}
        </div>

        {data && (
          <>
            {/* Live KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 text-center border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] font-bold uppercase text-slate-500">Pré-inscrits</div>
                <div className="text-2xl font-black text-[#0c2340] dark:text-white">{data.registrations_count}</div>
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl p-3 text-center border border-emerald-200 dark:border-emerald-800">
                <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Présents</div>
                <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300">{data.present_count}</div>
              </div>
              <div className="bg-amber-50 dark:bg-amber-950/30 rounded-2xl p-3 text-center border border-amber-200 dark:border-amber-800">
                <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">Absents</div>
                <div className="text-2xl font-black text-amber-700 dark:text-amber-300">{data.absent_count}</div>
              </div>
              <div className="bg-sky-50 dark:bg-sky-950/30 rounded-2xl p-3 text-center border border-sky-200 dark:border-sky-800">
                <div className="text-[10px] font-bold uppercase text-sky-700 dark:text-sky-400">Taux</div>
                <div className="text-2xl font-black text-sky-700 dark:text-sky-300">{data.attendance_rate_pct}%</div>
              </div>
            </div>

            {/* Scanner Controls */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <button
                type="button"
                onClick={() => setShowCamera(true)}
                className="w-full py-4 rounded-2xl bg-[#0c2340] hover:bg-[#16365f] text-amber-300 font-extrabold text-sm flex items-center justify-center gap-2.5 shadow-lg transition cursor-pointer"
              >
                <Camera className="w-5 h-5" /> Ouvrir la Caméra — Scanner QR Billets
              </button>

              {scanResult && (
                <div
                  className={`p-3.5 rounded-2xl text-xs font-extrabold flex items-center gap-2 ${
                    scanResult.type === 'ok'
                      ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                      : scanResult.type === 'warn'
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : 'bg-rose-100 text-rose-900 border border-rose-300'
                  }`}
                >
                  {scanResult.type === 'ok' ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="w-5 h-5 shrink-0 text-rose-600" />
                  )}
                  <span>{scanResult.text}</span>
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!code.trim()) return;
                  await validateTicket(code.trim());
                  setCode('');
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Ticket className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Saisir ou scanner code billet (ex: TKT-4794D387)"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono uppercase"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!code.trim()}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold disabled:opacity-50"
                >
                  Valider
                </button>
              </form>
            </div>

            {/* Walk-in Quick Check-in */}
            <form onSubmit={handleManualSubmit} className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-xs font-extrabold uppercase text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-sky-600" /> Pointage sur place (Participant non pré-inscrit)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  required
                  value={manual.full_name}
                  onChange={(e) => setManual({ ...manual, full_name: e.target.value })}
                  placeholder="Nom & Prénom *"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
                <input
                  value={manual.cne_or_cin}
                  onChange={(e) => setManual({ ...manual, cne_or_cin: e.target.value })}
                  placeholder="CNE / CIN"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs uppercase"
                />
                <input
                  value={manual.filiere_or_org}
                  onChange={(e) => setManual({ ...manual, filiere_or_org: e.target.value })}
                  placeholder="Filière / Organisme"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={savingManual}
                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold disabled:opacity-50"
              >
                {savingManual ? 'Enregistrement...' : 'Enregistrer Présence sur Place'}
              </button>
            </form>

            {/* Recent Check-ins */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-extrabold uppercase text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-600" /> Derniers pointages ({data.recent_attendees.length})
              </div>
              {data.recent_attendees.length === 0 ? (
                <div className="text-xs text-slate-400 py-4 text-center">Aucun participant pointé pour le moment.</div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                  {data.recent_attendees.map((att, i) => (
                    <div key={i} className="py-2 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">{att.full_name}</span>
                        {att.filiere_or_org && <span className="text-slate-500"> · {att.filiere_or_org}</span>}
                      </div>
                      <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">{att.ref}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {showCamera && (
        <QrCameraScannerModal
          onScan={validateTicket}
          onClose={() => setShowCamera(false)}
        />
      )}
    </div>
  );
};

export default PublicClubHostScannerPage;
