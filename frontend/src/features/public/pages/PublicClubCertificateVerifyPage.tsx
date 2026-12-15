import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Award, Building2, Calendar, CheckCircle2, MapPin, Search, ShieldAlert, ShieldCheck, UserCheck,
} from 'lucide-react';
import api from '@shared/lib/api';

interface VerifiedCertData {
  cert_ref: string;
  type: 'speaker' | 'participant';
  type_label: string;
  recipient_name: string;
  recipient_role: string;
  recipient_org: string;
  activity_title: string;
  event_date: string;
  location: string;
  club_name: string;
  club_logo_url: string | null;
  president_name: string;
  academic_year: string;
}

export const PublicClubCertificateVerifyPage: React.FC = () => {
  const { ref } = useParams();
  const navigate = useNavigate();
  const [queryRef, setQueryRef] = useState(ref || '');
  const [loading, setLoading] = useState(Boolean(ref));
  const [cert, setCert] = useState<VerifiedCertData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const clean = (ref || '').trim();
    if (!clean) {
      setLoading(false);
      setCert(null);
      setErrorMsg(null);
      return;
    }
    setQueryRef(clean);
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    api
      .get(`/public/club-certificates/${encodeURIComponent(clean)}`)
      .then((res) => {
        if (cancelled) return;
        if (res.data?.verified && res.data?.data) {
          setCert(res.data.data as VerifiedCertData);
        } else {
          setCert(null);
          setErrorMsg(res.data?.message || 'Référence introuvable ou invalide.');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setCert(null);
        setErrorMsg('Aucun certificat officiel ENCG Fès ne correspond à cette référence.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ref]);

  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = queryRef.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/verifier-certificat/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-screen zellige-canvas bg-[#f8f6f1] dark:bg-slate-950 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Royal Header */}
        <div className="bg-[#0c2340] text-white px-6 py-6 border-b-4 border-[#c59b27] text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-[11px] font-bold uppercase tracking-wider mb-2">
            <ShieldCheck className="w-3.5 h-3.5" /> Registre Officiel Anti-Falsification · ENCG Fès
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Vérification d’Authenticité — Certificats &amp; Attestations Clubs
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            École Nationale de Commerce et de Gestion de Fès · Université Sidi Mohamed Ben Abdellah (USMBA)
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* Manual lookup bar */}
          <form onSubmit={handleManualSearch} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={queryRef}
                onChange={(e) => setQueryRef(e.target.value)}
                placeholder="Saisir la référence (ex: CERT-SPK-A1B2C3D4)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#0c2340]"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-sm font-bold transition"
            >
              Vérifier
            </button>
          </form>

          {loading && (
            <div className="py-10 text-center text-sm text-slate-500 animate-pulse">
              Vérification cryptographique dans le registre ENCG Fès...
            </div>
          )}

          {!loading && cert && (
            <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-emerald-200 dark:border-emerald-900">
                <div className="inline-flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-extrabold text-sm">
                  <CheckCircle2 className="w-5 h-5" /> Document Authentique Vérifié ✓
                </div>
                <span className="px-3 py-1 rounded-full bg-[#0c2340] text-amber-300 font-mono text-xs font-bold">
                  {cert.cert_ref}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  {cert.type_label}
                </div>
                <div className="text-2xl font-extrabold text-[#0c2340] dark:text-white mt-1">
                  {cert.recipient_name}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {cert.recipient_role} · {cert.recipient_org}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-slate-500 font-semibold mb-1">
                    <Award className="w-3.5 h-3.5 text-amber-600" /> Événement Associatif
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white">{cert.activity_title}</div>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-slate-500 font-semibold mb-1">
                    <Building2 className="w-3.5 h-3.5 text-[#0c2340] dark:text-amber-400" /> Club Organisateur
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white">{cert.club_name}</div>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-slate-500 font-semibold mb-1">
                    <Calendar className="w-3.5 h-3.5 text-emerald-600" /> Date &amp; Année Universitaire
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {cert.event_date} ({cert.academic_year})
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-slate-500 font-semibold mb-1">
                    <MapPin className="w-3.5 h-3.5 text-rose-600" /> Lieu &amp; Signataire
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {cert.location} · <span className="font-normal text-slate-500">Prés. {cert.president_name}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 pt-2 text-[11px] text-emerald-800 dark:text-emerald-300 font-medium">
                <UserCheck className="w-4 h-4" />
                Certifié conforme par le Service Communication &amp; Vie Associative — ENCG Fès (USMBA).
              </div>
            </div>
          )}

          {!loading && errorMsg && (
            <div className="rounded-2xl border-2 border-rose-400/50 bg-rose-50 dark:bg-rose-950/30 p-5 text-center space-y-2">
              <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
              <div className="font-extrabold text-rose-800 dark:text-rose-200">Certificat Non Reconnu</div>
              <p className="text-xs text-rose-700 dark:text-rose-300">{errorMsg}</p>
            </div>
          )}

          {!loading && !cert && !errorMsg && (
            <div className="text-center py-6 text-xs text-slate-500">
              Scannez le QR Code présent sur un Certificat de Remerciement ou une Attestation de Participation ENCG Fès, ou saisissez sa référence ci-dessus.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PublicClubCertificateVerifyPage;
