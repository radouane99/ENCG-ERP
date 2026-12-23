import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, User, ShieldAlert, ArrowLeft, Loader2 } from 'lucide-react';
import { studentsApi } from '@shared/api/students';

export default function ManageStudentCreditPage() {
  const { id } = useParams();

  const { data: student, isLoading } = useQuery({
    queryKey: ['student-credit-detail', id],
    queryFn: () => studentsApi.getStudent(id!),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
        <span>Chargement du dossier étudiant…</span>
      </div>
    );
  }

  const fullName =
    student?.user?.name ||
    `${student?.first_name || ''} ${student?.last_name || ''}`.trim() ||
    `Étudiant #${id}`;
  const filiereName = student?.latest_pathway?.filiere?.name || student?.filiere?.name || 'Non affecté';
  const semesterLabel = student?.latest_pathway?.current_semester
    ? `Semestre ${student.latest_pathway.current_semester}`
    : '—';

  return (
    <div className="space-y-6 animate-in max-w-[1200px] mx-auto pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-card border border-border flex items-center justify-center text-[#1a3673] shrink-0 shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-[#1a3673] dark:text-white erp-page-title">
              Dossier Crédits & Dérogation Exceptionnelle
            </h1>
            <p className="text-muted-foreground mt-0.5 text-xs font-semibold">
              Fiche d'aménagement académique de {fullName}
            </p>
          </div>
        </div>
        <Link
          to="/academic/credits-derogations"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Retour à la liste</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-card border border-border rounded-2xl shadow-sm p-6">
          <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-5 flex items-center gap-2">
            <User className="w-4 h-4" /> Fiche Étudiant (PostgreSQL)
          </h3>

          <div className="flex items-center gap-4 mb-6">
            <div className="w-14 h-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-xl shrink-0">
              {fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="font-bold text-foreground text-base truncate">{fullName}</div>
              <div className="text-xs text-muted-foreground truncate">{student?.user?.email || '—'}</div>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center py-2.5 border-b border-border">
              <span className="font-bold text-muted-foreground uppercase">CNE / Matricule</span>
              <span className="font-mono font-bold text-foreground">{student?.cne || student?.student_number || '—'}</span>
            </div>
            <div className="flex justify-between items-center py-2.5 border-b border-border">
              <span className="font-bold text-muted-foreground uppercase">CIN</span>
              <span className="font-mono font-bold text-foreground">{student?.cin || '—'}</span>
            </div>
            <div className="flex justify-between items-center py-2.5 border-b border-border">
              <span className="font-bold text-muted-foreground uppercase">Filière</span>
              <span className="font-bold text-foreground text-right">{filiereName}</span>
            </div>
            <div className="flex justify-between items-center py-2.5">
              <span className="font-bold text-muted-foreground uppercase">Niveau</span>
              <span className="font-bold text-foreground text-right">{semesterLabel}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-card border border-border rounded-2xl shadow-sm p-6 space-y-4">
          <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" /> Suivi des Dettes & Réinscriptions
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            La gestion officielle des modules en dette, délibérations de jury et dérogations est centralisée dans la fiche complète de l'étudiant et le module Délibérations / PV pour garantir la traçabilité réglementaire.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to={`/admin/students/${student?.id ?? id}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90"
            >
              Ouvrir la Fiche Étudiant Complète
            </Link>
            <Link
              to="/admin/grades/pv"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-muted/40 hover:bg-muted text-foreground text-xs font-bold"
            >
              Ouvrir Délibérations & PV
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
